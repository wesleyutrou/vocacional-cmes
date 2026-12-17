-- =====================================================================
-- Integrações (Groq). Rode no SQL Editor do Supabase DEPOIS do schema.sql.
-- Pode rodar de novo sem problema.
--
-- Onde fica a chave: no Vault do Supabase (cofre criptografado do próprio
-- banco). O navegador só consegue GRAVAR a chave (pela função abaixo, e só
-- superior/secretário); ninguém lê de volta pela API. Quem usa a chave é a
-- Edge Function "groq" (supabase/functions/groq), que roda no servidor do
-- Supabase com a service_role.
-- =====================================================================

create extension if not exists supabase_vault with schema vault;  -- já vem ligado no Supabase

-- Estado visível da integração (nunca a chave): conectado, final da chave, último teste.
create table if not exists public.integracoes (
  nome text primary key check (nome in ('groq')),
  conectado boolean not null default false,
  final_chave text,
  testado_em timestamptz,
  erro text,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references public.profiles(id) on delete set null
);
alter table public.integracoes enable row level security;
drop policy if exists p_integ_sel on public.integracoes;
create policy p_integ_sel on public.integracoes for select to authenticated using (public.is_gestor());
-- Sem política de escrita: só as funções abaixo mexem nesta tabela.

-- Superior/secretário guarda (ou troca) a chave. Ela vai para o Vault.
create or replace function public.salvar_chave_integracao(p_nome text, p_chave text) returns void
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_chave text := btrim(coalesce(p_chave, ''));
begin
  if not public.is_gestor() then raise exception 'Sem permissão'; end if;
  if p_nome is distinct from 'groq' then raise exception 'Integração desconhecida'; end if;
  if length(v_chave) < 20 or v_chave ~ '\s' then raise exception 'Essa chave não parece completa'; end if;
  select id into v_id from vault.secrets where name = 'integracao_' || p_nome;
  if v_id is null then
    perform vault.create_secret(v_chave, 'integracao_' || p_nome, 'Chave da integração ' || p_nome || ' (Vocacional CMES)');
  else
    perform vault.update_secret(v_id, v_chave);
  end if;
  insert into public.integracoes (nome, conectado, final_chave, testado_em, erro, atualizado_em, atualizado_por)
  values (p_nome, false, right(v_chave, 4), null, null, now(), auth.uid())
  on conflict (nome) do update set conectado = false, final_chave = excluded.final_chave, testado_em = null,
    erro = null, atualizado_em = now(), atualizado_por = auth.uid();
end $$;

create or replace function public.remover_chave_integracao(p_nome text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_gestor() then raise exception 'Sem permissão'; end if;
  delete from vault.secrets where name = 'integracao_' || p_nome;
  update public.integracoes set conectado = false, final_chave = null, testado_em = null, erro = null,
    atualizado_em = now(), atualizado_por = auth.uid() where nome = p_nome;
end $$;

-- Para a equipe saber se mostra a opção do áudio-resumo (só sim/não, nada da chave).
create or replace function public.integracao_pronta(p_nome text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.meu_papel() is not null
     and coalesce((select conectado from public.integracoes where nome = p_nome), false);
$$;

-- Só a Edge Function (service_role) lê a chave e registra o resultado do teste.
create or replace function public.ler_chave_integracao(p_nome text) returns text
language sql stable security definer set search_path = public as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'integracao_' || p_nome limit 1;
$$;

create or replace function public.registrar_teste_integracao(p_nome text, p_ok boolean, p_erro text) returns void
language sql security definer set search_path = public as $$
  update public.integracoes set conectado = p_ok, testado_em = now(), erro = p_erro where nome = p_nome;
$$;

revoke all on function public.salvar_chave_integracao(text, text) from public, anon;
revoke all on function public.remover_chave_integracao(text) from public, anon;
revoke all on function public.integracao_pronta(text) from public, anon;
revoke all on function public.ler_chave_integracao(text) from public, anon, authenticated;
revoke all on function public.registrar_teste_integracao(text, boolean, text) from public, anon, authenticated;
grant execute on function public.salvar_chave_integracao(text, text) to authenticated;
grant execute on function public.remover_chave_integracao(text) to authenticated;
grant execute on function public.integracao_pronta(text) to authenticated;
grant execute on function public.ler_chave_integracao(text) to service_role;
grant execute on function public.registrar_teste_integracao(text, boolean, text) to service_role;
