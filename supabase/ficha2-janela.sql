-- Ficha 2: janela de chegada e saída pela origem do vocacionado (aprovada pelo Frei Douglas em 17/12/2026).
-- Rodar uma vez no Supabase (SQL Editor). Pode rodar de novo sem problema.
-- - mora em SP (estado): chega na sexta-feira do encontro e sai no domingo;
-- - outro estado: chega na quinta ou na sexta e sai no domingo ou, no máximo, na segunda-feira.
-- A Ficha 2 só mostra esses dias, e o banco recusa gravar datas fora deles (mesmo que algo passe na tela).
-- Exceção autorizada, se um dia houver, é feita pela gestão no sistema (Editar ficha), nunca pela ficha pública.

create or replace function public.janela_encontro(p_inicio date, p_fim date, p_uf text,
  out chegada_min date, out chegada_max date, out saida_min date, out saida_max date)
language sql immutable as $$
  select x.sexta - case when x.sp then 0 else 1 end, x.sexta, x.domingo, x.domingo + case when x.sp then 0 else 1 end
  from (select p_inicio - ((extract(dow from p_inicio)::int - 5 + 7) % 7) as sexta,
               p_fim + ((7 - extract(dow from p_fim)::int) % 7) as domingo,
               upper(coalesce(p_uf, '')) = 'SP' as sp) x
$$;

-- a Ficha 2 passa a receber o estado e a cidade (da Ficha 1) para montar o calendário certo
create or replace function public.pre_ficha_info(p_token uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'nome', split_part(v.nome, ' ', 1),
    'nome_completo', v.nome,
    'uf', coalesce(v.uf, ''),
    'cidade', v.cidade,
    'ja_enviou', v.pre_ficha_em is not null,
    'encontro', (select json_build_object('titulo', e.titulo, 'inicio', e.data_inicio, 'fim', e.data_fim, 'valor', e.valor_contribuicao)
                 from public.encontros e where e.data_fim >= current_date and e.tipo = 'encontro' and e.aberto
                 order by e.data_inicio limit 1)
  )
  from public.vocacionados v where v.token = p_token and v.status in ('ativo','espera')
$$;
grant execute on function public.pre_ficha_info(uuid) to anon, authenticated;

create or replace function public.enviar_pre_ficha(p_token uuid, p_dados jsonb) returns boolean
language plpgsql security definer set search_path = public as $$
declare n int; v public.vocacionados; e public.encontros; j record; c date; s date;
begin
  if coalesce((p_dados->>'consentimento')::boolean, false) is not true then
    raise exception 'Consentimento obrigatório';
  end if;
  select * into v from public.vocacionados where token = p_token and status in ('ativo','espera');
  if v.id is null then return false; end if;
  -- quem vem ao encontro: chegada e saída obrigatórias e dentro da janela da sua origem
  if coalesce((p_dados->>'presenca')::boolean, false) then
    select * into e from public.encontros
      where data_fim >= current_date and tipo = 'encontro' and aberto order by data_inicio limit 1;
    if e.id is not null then
      c := nullif(p_dados->>'chegada_data', '')::date;
      s := nullif(p_dados->>'saida_data', '')::date;
      select * into j from public.janela_encontro(e.data_inicio, e.data_fim, v.uf);
      if c is null or s is null or c < j.chegada_min or c > j.chegada_max or s < j.saida_min or s > j.saida_max or s < c then
        raise exception 'Datas fora do período permitido para a sua origem';
      end if;
    end if;
  end if;
  update public.vocacionados set
    pre_ficha = p_dados - 'presenca' - 'chegada' - 'saida' - 'como_chega' - 'comprovante_path',
    pre_ficha_em = now(),
    presenca_confirmada = (p_dados->>'presenca')::boolean,
    chegada = p_dados->>'chegada',
    saida_retiro = p_dados->>'saida',
    como_chega = p_dados->>'como_chega',
    comprovante_path = p_dados->>'comprovante_path'
  where id = v.id;
  get diagnostics n = row_count;
  return n = 1;
end $$;
grant execute on function public.enviar_pre_ficha(uuid, jsonb) to anon, authenticated;

notify pgrst, 'reload schema';
