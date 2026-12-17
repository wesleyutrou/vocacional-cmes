-- Ajustes de dezembro/2026 (apontamentos do frei). Rodar uma vez no SQL Editor do Supabase; pode rodar de novo.
-- Enquanto não rodar, o app continua funcionando: o selo de mensagem fica só no aparelho e o abrir/fechar encontro avisa.

-- 1. Selo "mensagem enviada" na Triagem e nas Fichas: quando a equipe abriu o WhatsApp com a mensagem pronta
alter table public.inscricoes add column if not exists mensagem_enviada_em timestamptz;

-- 2. Abrir/fechar encontro: fechado, ele não aparece na Ficha 2, nas mensagens nem na tela do acompanhador
alter table public.encontros add column if not exists aberto boolean not null default true;

-- 3. A Ficha 2 cumprimenta pelo nome do jovem, sem título ("Frei Fulano" virava "Frei"): devolve também o nome
--    completo, e só considera encontros abertos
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
grant execute on function public.pre_ficha_info(uuid) to anon, authenticated;

notify pgrst, 'reload schema';
