-- =====================================================================
-- Sistema Vocacional CMES · esquema do banco (Supabase / PostgreSQL)
-- Rode este arquivo inteiro uma vez no Supabase: SQL Editor › New query › Run.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Pessoas da equipe (ligadas ao login do Supabase)
-- papel: acompanhador | superior (Frei Douglas) | secretario (Frei Alex) | admin (comunicação/TI)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '',
  papel text not null default 'acompanhador'
    check (papel in ('acompanhador','superior','secretario','admin')),
  ativo boolean not null default false,  -- o admin libera o acesso
  criado_em timestamptz not null default now()
);

-- Cria o perfil automaticamente quando um usuário é convidado/criado.
create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nome)
  values (new.id, coalesce(new.raw_user_meta_data->>'nome', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.novo_usuario();

-- Funções de papel (usadas nas regras de acesso)
create or replace function public.meu_papel() returns text
language sql stable security definer set search_path = public as $$
  select papel from public.profiles where id = auth.uid() and ativo
$$;

create or replace function public.is_gestor() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.meu_papel() in ('superior','secretario'), false)
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.meu_papel() = 'admin', false)
$$;

-- ---------------------------------------------------------------------
-- Calendário: encontros, retiros
-- ---------------------------------------------------------------------
create table if not exists public.encontros (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  tipo text not null default 'encontro' check (tipo in ('encontro','opcao_vida','outro')),
  data_inicio date not null,
  data_fim date not null,
  valor_contribuicao numeric(10,2),
  aberto boolean not null default true, -- fechado: some da Ficha 2, das mensagens e da tela do acompanhador
  criado_em timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Inscrições (ficha que o jovem preenche no link público)
-- ---------------------------------------------------------------------
create table if not exists public.inscricoes (
  id uuid primary key default gen_random_uuid(),
  criado_em timestamptz not null default now(),
  nome text not null,
  nascimento date not null,
  cidade text not null,
  uf text not null,
  whatsapp text not null,
  email text,
  redes_sociais text,
  ensino_medio text not null check (ensino_medio in ('completo','cursando','incompleto')),
  vocacao_regressa boolean not null,
  regressa_detalhe text,
  ensino_medio_detalhe text,            -- cursando: quando conclui; não concluiu: o motivo de ter parado
  como_conheceu text,
  ciente_sao_paulo boolean not null default false,
  consentimento boolean not null check (consentimento),
  foto_path text,
  -- preenchidos pelo sistema
  triagem text,
  motivo_triagem text,
  status text not null default 'nova' check (status in ('nova','aprovada','reprovada')),
  motivo_reprovacao text,
  decidido_por uuid references public.profiles(id),
  decidido_em timestamptz,
  vocacionado_id uuid
);

-- Pré-triagem automática: idade 17–32, ensino médio e vocação regressa.
create or replace function public.pre_triagem() returns trigger
language plpgsql as $$
declare idade int;
begin
  idade := date_part('year', age(current_date, new.nascimento));
  if new.vocacao_regressa then
    new.triagem := 'pre_reprovada'; new.motivo_triagem := 'Vocação regressa';
  elsif idade > 32 then
    new.triagem := 'pre_reprovada'; new.motivo_triagem := 'Acima de 32 anos';
  elsif idade < 17 then
    new.triagem := 'em_espera'; new.motivo_triagem := 'Menor de 17 anos';
  elsif new.ensino_medio <> 'completo' then
    new.triagem := 'em_espera'; new.motivo_triagem := 'Ensino médio não concluído';
  else
    new.triagem := 'pre_aprovada'; new.motivo_triagem := null;
  end if;
  new.status := 'nova';
  new.decidido_por := null; new.decidido_em := null; new.vocacionado_id := null;
  return new;
end $$;

drop trigger if exists inscricoes_triagem on public.inscricoes;
create trigger inscricoes_triagem before insert on public.inscricoes
  for each row execute function public.pre_triagem();

-- ---------------------------------------------------------------------
-- Vocacionados (criados ao aprovar a inscrição ou cadastrados pela gestão)
-- ---------------------------------------------------------------------
create table if not exists public.vocacionados (
  id uuid primary key default gen_random_uuid(),
  criado_em timestamptz not null default now(),
  inscricao_id uuid references public.inscricoes(id),
  nome text not null,
  nascimento date,
  cidade text,
  uf text,
  whatsapp text,
  email text,
  foto_path text,
  acompanhador_id uuid references public.profiles(id),
  status text not null default 'ativo' check (status in ('ativo','espera','saiu','ingressou')),
  motivo_saida text,
  saida_detalhe text,
  token uuid not null default gen_random_uuid() unique,  -- link único da pré-ficha
  pre_ficha jsonb,
  pre_ficha_em timestamptz,
  presenca_confirmada boolean,
  chegada text,
  saida_retiro text,
  como_chega text,
  comprovante_path text
);

alter table public.inscricoes add column if not exists ensino_medio_detalhe text; -- bancos criados antes da coluna
alter table public.inscricoes add column if not exists mensagem_enviada_em timestamptz; -- selo "mensagem enviada"
alter table public.encontros add column if not exists aberto boolean not null default true;
alter table public.inscricoes drop constraint if exists inscricoes_vocacionado_fk;
alter table public.inscricoes add constraint inscricoes_vocacionado_fk
  foreign key (vocacionado_id) references public.vocacionados(id) on delete set null;

create index if not exists vocacionados_acomp_idx on public.vocacionados(acompanhador_id);

create or replace function public.posso_ver(vid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_gestor()
      or exists (select 1 from public.vocacionados v where v.id = vid and v.acompanhador_id = auth.uid())
$$;

-- ---------------------------------------------------------------------
-- Acompanhamento
-- ---------------------------------------------------------------------
create table if not exists public.presencas (
  id uuid primary key default gen_random_uuid(),
  vocacionado_id uuid not null references public.vocacionados(id) on delete cascade,
  encontro_id uuid not null references public.encontros(id) on delete cascade,
  presente boolean not null,
  motivo text,
  registrado_por uuid references public.profiles(id) default auth.uid(),
  criado_em timestamptz not null default now(),
  unique (vocacionado_id, encontro_id)
);

-- blocos: lista de 9 itens {bloco, texto, conversado (true/false/null)}
create table if not exists public.atendimentos (
  id uuid primary key default gen_random_uuid(),
  vocacionado_id uuid not null references public.vocacionados(id) on delete cascade,
  encontro_id uuid references public.encontros(id) on delete set null,
  tipo text not null default 'encontro' check (tipo in ('encontro','experiencia','online','whatsapp')),
  acompanhador_id uuid references public.profiles(id) default auth.uid(),
  data date not null default current_date,
  blocos jsonb not null default '[]'::jsonb,
  foto_folha_path text,
  finalizado boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.experiencias (
  id uuid primary key default gen_random_uuid(),
  vocacionado_id uuid not null references public.vocacionados(id) on delete cascade,
  inicio date not null,
  fim date not null,
  observacao text,
  criado_em timestamptz not null default now()
);

create table if not exists public.observacoes (
  id uuid primary key default gen_random_uuid(),
  vocacionado_id uuid not null references public.vocacionados(id) on delete cascade,
  autor_id uuid references public.profiles(id) default auth.uid(),
  texto text not null,
  tratada boolean not null default false,
  tratada_em timestamptz,
  criado_em timestamptz not null default now()
);

-- Assuntos não conversados (geram alerta ao acompanhador e à gestão)
create table if not exists public.alertas (
  id uuid primary key default gen_random_uuid(),
  vocacionado_id uuid not null references public.vocacionados(id) on delete cascade,
  atendimento_id uuid references public.atendimentos(id) on delete cascade,
  bloco text not null,
  resolvido boolean not null default false,
  resolvido_em timestamptz,
  criado_em timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Funções públicas (o jovem não tem login)
-- ---------------------------------------------------------------------

-- Dados mínimos para a página da pré-ficha (só com o link único)
create or replace function public.pre_ficha_info(p_token uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'nome', split_part(v.nome, ' ', 1),
    'nome_completo', v.nome,
    'ja_enviou', v.pre_ficha_em is not null,
    'encontro', (select json_build_object('titulo', e.titulo, 'inicio', e.data_inicio, 'fim', e.data_fim, 'valor', e.valor_contribuicao)
                 from public.encontros e where e.data_fim >= current_date and e.tipo = 'encontro' and e.aberto
                 order by e.data_inicio limit 1)
  )
  from public.vocacionados v where v.token = p_token and v.status in ('ativo','espera')
$$;

create or replace function public.enviar_pre_ficha(p_token uuid, p_dados jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if coalesce((p_dados->>'consentimento')::boolean, false) is not true then
    raise exception 'Consentimento obrigatório';
  end if;
  update public.vocacionados set
    pre_ficha = p_dados - 'presenca' - 'chegada' - 'saida' - 'como_chega' - 'comprovante_path',
    pre_ficha_em = now(),
    presenca_confirmada = (p_dados->>'presenca')::boolean,
    chegada = p_dados->>'chegada',
    saida_retiro = p_dados->>'saida',
    como_chega = p_dados->>'como_chega',
    comprovante_path = p_dados->>'comprovante_path'
  where token = p_token and status in ('ativo','espera');
  get diagnostics n = row_count;
  return n = 1;
end $$;

-- Aprovação: cria o vocacionado a partir da inscrição
create or replace function public.aprovar_inscricao(p_inscricao uuid, p_acompanhador uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare i public.inscricoes; vid uuid;
begin
  if not public.is_gestor() then raise exception 'Sem permissão'; end if;
  select * into i from public.inscricoes where id = p_inscricao for update;
  if i.id is null then raise exception 'Inscrição não encontrada'; end if;
  if i.vocacionado_id is not null then return i.vocacionado_id; end if;
  insert into public.vocacionados (inscricao_id, nome, nascimento, cidade, uf, whatsapp, email, foto_path, acompanhador_id, status)
  values (i.id, i.nome, i.nascimento, i.cidade, i.uf, i.whatsapp, i.email, i.foto_path, p_acompanhador,
          case when i.triagem = 'em_espera' then 'espera' else 'ativo' end)
  returning id into vid;
  update public.inscricoes set status = 'aprovada', decidido_por = auth.uid(), decidido_em = now(), vocacionado_id = vid
  where id = p_inscricao;
  return vid;
end $$;

-- Números do processo (sem dados pessoais) para gestão e admin
create or replace function public.numeros_processo(p_ano int) returns json
language sql stable security definer set search_path = public as $$
  select case when public.is_gestor() or public.is_admin() then json_build_object(
    'inscricoes', (select count(*) from inscricoes where date_part('year', criado_em) = p_ano),
    'pre_aprovadas', (select count(*) from inscricoes where date_part('year', criado_em) = p_ano and triagem = 'pre_aprovada'),
    'pre_reprovadas', (select count(*) from inscricoes where date_part('year', criado_em) = p_ano and triagem = 'pre_reprovada'),
    'em_espera', (select count(*) from inscricoes where date_part('year', criado_em) = p_ano and triagem = 'em_espera'),
    'aprovadas', (select count(*) from inscricoes where date_part('year', criado_em) = p_ano and status = 'aprovada'),
    'vocacionados_ativos', (select count(*) from vocacionados where status = 'ativo'),
    'ingressos', (select count(*) from vocacionados where status = 'ingressou' and date_part('year', criado_em) = p_ano),
    'origem', (select coalesce(json_object_agg(c, n), '{}'::json) from (
        select coalesce(como_conheceu, 'Não informado') c, count(*) n from inscricoes
        where date_part('year', criado_em) = p_ano group by 1) o),
    'saidas', (select coalesce(json_object_agg(m, n), '{}'::json) from (
        select coalesce(motivo_saida, 'Não informado') m, count(*) n from vocacionados where status = 'saiu' group by 1) s),
    'motivos_triagem', (select coalesce(json_object_agg(m, n), '{}'::json) from (
        select motivo_triagem m, count(*) n from inscricoes
        where date_part('year', criado_em) = p_ano and motivo_triagem is not null group by 1) t)
  ) else null end
$$;

-- ---------------------------------------------------------------------
-- Regras de acesso (Row Level Security)
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.encontros enable row level security;
alter table public.inscricoes enable row level security;
alter table public.vocacionados enable row level security;
alter table public.presencas enable row level security;
alter table public.atendimentos enable row level security;
alter table public.experiencias enable row level security;
alter table public.observacoes enable row level security;
alter table public.alertas enable row level security;

-- profiles: a equipe vê os nomes; só o admin muda papéis
drop policy if exists p_profiles_sel on public.profiles;
create policy p_profiles_sel on public.profiles for select to authenticated using (true);
drop policy if exists p_profiles_upd on public.profiles;
create policy p_profiles_upd on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- encontros: todos da equipe veem; gestão e admin editam
drop policy if exists p_enc_sel on public.encontros;
create policy p_enc_sel on public.encontros for select to authenticated using (true);
drop policy if exists p_enc_all on public.encontros;
create policy p_enc_all on public.encontros for all to authenticated
  using (public.is_gestor() or public.is_admin()) with check (public.is_gestor() or public.is_admin());

-- inscricoes: qualquer pessoa envia; só a gestão lê e decide
drop policy if exists p_insc_ins on public.inscricoes;
create policy p_insc_ins on public.inscricoes for insert to anon, authenticated with check (consentimento);
drop policy if exists p_insc_sel on public.inscricoes;
create policy p_insc_sel on public.inscricoes for select to authenticated using (public.is_gestor());
drop policy if exists p_insc_upd on public.inscricoes;
create policy p_insc_upd on public.inscricoes for update to authenticated
  using (public.is_gestor()) with check (public.is_gestor());

-- vocacionados: acompanhador vê os seus; gestão vê e edita todos
drop policy if exists p_voc_sel on public.vocacionados;
create policy p_voc_sel on public.vocacionados for select to authenticated
  using (public.is_gestor() or acompanhador_id = auth.uid());
drop policy if exists p_voc_ins on public.vocacionados;
create policy p_voc_ins on public.vocacionados for insert to authenticated with check (public.is_gestor());
drop policy if exists p_voc_upd on public.vocacionados;
create policy p_voc_upd on public.vocacionados for update to authenticated
  using (public.is_gestor() or acompanhador_id = auth.uid())
  with check (public.is_gestor() or acompanhador_id = auth.uid());

-- acompanhamento: quem pode ver o vocacionado
drop policy if exists p_pres_all on public.presencas;
create policy p_pres_all on public.presencas for all to authenticated
  using (public.posso_ver(vocacionado_id)) with check (public.posso_ver(vocacionado_id));
drop policy if exists p_at_all on public.atendimentos;
create policy p_at_all on public.atendimentos for all to authenticated
  using (public.posso_ver(vocacionado_id)) with check (public.posso_ver(vocacionado_id));
drop policy if exists p_exp_all on public.experiencias;
create policy p_exp_all on public.experiencias for all to authenticated
  using (public.posso_ver(vocacionado_id)) with check (public.posso_ver(vocacionado_id));
drop policy if exists p_al_all on public.alertas;
create policy p_al_all on public.alertas for all to authenticated
  using (public.posso_ver(vocacionado_id)) with check (public.posso_ver(vocacionado_id));

-- observações: gestão escreve; acompanhador lê e marca como tratada
drop policy if exists p_obs_sel on public.observacoes;
create policy p_obs_sel on public.observacoes for select to authenticated using (public.posso_ver(vocacionado_id));
drop policy if exists p_obs_ins on public.observacoes;
create policy p_obs_ins on public.observacoes for insert to authenticated with check (public.is_gestor());
drop policy if exists p_obs_upd on public.observacoes;
create policy p_obs_upd on public.observacoes for update to authenticated
  using (public.posso_ver(vocacionado_id)) with check (public.posso_ver(vocacionado_id));

-- Funções públicas liberadas para quem não tem login
grant execute on function public.pre_ficha_info(uuid) to anon, authenticated;
grant execute on function public.enviar_pre_ficha(uuid, jsonb) to anon, authenticated;
grant execute on function public.aprovar_inscricao(uuid, uuid) to authenticated;
grant execute on function public.numeros_processo(int) to authenticated;
revoke execute on function public.aprovar_inscricao(uuid, uuid) from anon;
revoke execute on function public.numeros_processo(int) from anon;

-- Função simples usada pela tarefa diária que mantém o projeto ativo
create or replace function public.ping() returns text language sql stable as $$ select 'ok' $$;
grant execute on function public.ping() to anon;

-- ---------------------------------------------------------------------
-- Arquivos (fotos do rosto, comprovantes, fotos das folhas)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public) values
  ('fotos', 'fotos', false), ('comprovantes', 'comprovantes', false), ('folhas', 'folhas', false)
on conflict (id) do nothing;

-- O jovem (sem login) pode ENVIAR foto e comprovante, nunca ler.
drop policy if exists s_pub_ins on storage.objects;
create policy s_pub_ins on storage.objects for insert to anon, authenticated
  with check (bucket_id in ('fotos','comprovantes'));
-- A equipe vê fotos do rosto; comprovantes só a gestão.
drop policy if exists s_fotos_sel on storage.objects;
create policy s_fotos_sel on storage.objects for select to authenticated
  using (bucket_id = 'fotos' or (bucket_id = 'comprovantes' and public.is_gestor()));
-- Fotos das folhas: quem enviou e a gestão.
drop policy if exists s_folhas_ins on storage.objects;
create policy s_folhas_ins on storage.objects for insert to authenticated with check (bucket_id = 'folhas');
drop policy if exists s_folhas_sel on storage.objects;
create policy s_folhas_sel on storage.objects for select to authenticated
  using (bucket_id = 'folhas' and (owner = auth.uid() or public.is_gestor()));
