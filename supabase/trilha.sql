-- =====================================================================
-- Trilha de vídeos (formação e discernimento), liberados um a um pelo acompanhador.
-- Rode este arquivo uma vez no Supabase, DEPOIS do schema.sql: SQL Editor › New query › Run.
-- Pode rodar de novo sem estragar nada (só cria o que falta).
--
-- Quantos vídeos, quais e em que ordem: tudo fica na tabela trilha_videos, editável pela gestão na
-- tela "Trilha" do sistema. O código não tem número fixo de vídeos.
-- =====================================================================

-- Os vídeos da trilha, na ordem em que normalmente são liberados
create table if not exists public.trilha_videos (
  id uuid primary key default gen_random_uuid(),
  ordem int not null default 0,
  titulo text not null,
  video_url text not null default '',      -- link do YouTube (não listado) ou de um arquivo .mp4
  contexto text not null default '',       -- uma frase de contexto, antes do vídeo
  pergunta text not null default '',       -- pergunta de reflexão para o próximo encontro (opcional)
  exemplo boolean not null default false,  -- marcado = exemplo, ainda não aprovado pelo Frei Douglas
  ativo boolean not null default true,     -- desmarcado = sai da trilha (o que já foi liberado continua visível ao jovem)
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- Cada vídeo liberado para cada vocacionado: quando, por quem, quando assistiu e o que ficou para ele
create table if not exists public.trilha_liberacoes (
  id uuid primary key default gen_random_uuid(),
  vocacionado_id uuid not null references public.vocacionados(id) on delete cascade,
  video_id uuid not null references public.trilha_videos(id) on delete cascade,
  liberado_em timestamptz not null default now(),
  liberado_por uuid references public.profiles(id) default auth.uid(),
  assistido_em timestamptz,
  resposta text,
  respondido_em timestamptz,
  unique (vocacionado_id, video_id)
);
create index if not exists trilha_lib_voc_idx on public.trilha_liberacoes(vocacionado_id);

-- Ajustes da trilha (uma linha só): depois de quantos dias sem assistir o acompanhador recebe um lembrete
create table if not exists public.trilha_config (
  id int primary key default 1 check (id = 1),
  lembrete_dias int not null default 7 check (lembrete_dias between 1 and 90),
  atualizado_em timestamptz not null default now()
);
insert into public.trilha_config (id) values (1) on conflict (id) do nothing;

-- Temas genéricos de discernimento, para a trilha já ter forma. Vêm marcados como exemplo (selo só para a equipe; o
-- jovem não vê): o Frei Douglas aprova, troca, tira ou reordena na tela Trilha, e cada vídeo ganha o seu link lá.
insert into public.trilha_videos (ordem, titulo, contexto, pergunta, exemplo)
select * from (values
  (1, 'Toda vida é um chamado', 'Antes de qualquer caminho, Deus chama cada um pelo nome: à vida, à fé e a amar.', 'Quando você percebeu pela primeira vez essa inquietação?', true),
  (2, 'Escutar no silêncio', 'Discernir começa por escutar. Sem oração, a vocação vira só uma ideia.', 'Como está hoje o seu tempo de oração pessoal?', true),
  (3, 'Quem sou eu diante de Deus', 'A sua história, a sua família e os seus dons também falam do chamado.', 'Que dons você reconhece em você, e como gostaria de usá-los?', true),
  (4, 'Os caminhos da vocação', 'Matrimônio, sacerdócio e vida consagrada: caminhos diferentes para a mesma santidade.', 'Qual desses caminhos mais mexe com você, e por quê?', true),
  (5, 'A vida consagrada', 'Castidade, pobreza e obediência não são perdas: são um jeito de amar com o coração livre.', 'Qual dos três votos parece mais difícil para você hoje?', true),
  (6, 'O Carmelo: contemplar para evangelizar', 'Oração, vida fraterna e missão: o jeito carmelita de seguir Jesus.', 'O que mais chamou a sua atenção nesse jeito de viver?', true),
  (7, 'Medos e resistências', 'Quem é chamado também sente medo. Dar nome ao medo é o primeiro passo para atravessá-lo.', 'O que mais pesa quando você pensa em dar um passo?', true),
  (8, 'Maria, o sim que confia', 'Maria não viu o caminho inteiro, e mesmo assim disse sim.', 'Que pequeno sim você pode dar nesta semana?', true),
  (9, 'O Espírito Santo que guia', 'Discernir não é decidir sozinho: é deixar-se conduzir pelo Espírito, com quem acompanha você.', 'O que você precisa conversar com o seu acompanhador?', true),
  (10, 'O próximo passo', 'Ninguém sobe vendo o caminho inteiro. Basta o próximo passo.', 'Qual seria, hoje, o seu próximo passo concreto?', true)
) as x(ordem, titulo, contexto, pergunta, exemplo)
where not exists (select 1 from public.trilha_videos);

-- ---------------------------------------------------------------------
-- Regras de acesso: a gestão edita a lista; cada acompanhador só mexe na trilha dos seus vocacionados;
-- Frei Douglas e Frei Alex (gestão) veem todas. O jovem não tem login: usa só as duas funções abaixo.
-- ---------------------------------------------------------------------
alter table public.trilha_videos enable row level security;
alter table public.trilha_liberacoes enable row level security;
alter table public.trilha_config enable row level security;

drop policy if exists p_tv_sel on public.trilha_videos;
create policy p_tv_sel on public.trilha_videos for select to authenticated using (true);
drop policy if exists p_tv_all on public.trilha_videos;
create policy p_tv_all on public.trilha_videos for all to authenticated
  using (public.is_gestor()) with check (public.is_gestor());

drop policy if exists p_tl_all on public.trilha_liberacoes;
create policy p_tl_all on public.trilha_liberacoes for all to authenticated
  using (public.posso_ver(vocacionado_id)) with check (public.posso_ver(vocacionado_id));

drop policy if exists p_tc_sel on public.trilha_config;
create policy p_tc_sel on public.trilha_config for select to authenticated using (true);
drop policy if exists p_tc_upd on public.trilha_config;
create policy p_tc_upd on public.trilha_config for update to authenticated
  using (public.is_gestor()) with check (public.is_gestor());

-- ---------------------------------------------------------------------
-- Funções do jovem (link pessoal, sem login): o mesmo token do link da pré-ficha
-- ---------------------------------------------------------------------

-- O que o jovem vê: os vídeos já liberados (o mais recente é o "de agora") e quantos passos ainda estão fechados,
-- sem título nem nada dos próximos.
create or replace function public.trilha_info(p_token uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'nome', split_part(v.nome, ' ', 1),
    'liberados', coalesce((
      select json_agg(json_build_object(
        'id', t.id, 'titulo', t.titulo, 'video_url', t.video_url, 'contexto', t.contexto, 'pergunta', t.pergunta,
        'liberado_em', l.liberado_em, 'assistido_em', l.assistido_em, 'resposta', l.resposta
      ) order by l.liberado_em desc)
      from public.trilha_liberacoes l join public.trilha_videos t on t.id = l.video_id
      where l.vocacionado_id = v.id), '[]'::json),
    'fechados', (select count(*) from public.trilha_videos t where t.ativo
                 and not exists (select 1 from public.trilha_liberacoes l where l.video_id = t.id and l.vocacionado_id = v.id))
  )
  from public.vocacionados v where v.token = p_token and v.status in ('ativo','espera')
$$;

-- "Assisti", com a resposta opcional "O que ficou para você?". Só vale para um vídeo já liberado a ele.
create or replace function public.trilha_assisti(p_token uuid, p_video uuid, p_resposta text) returns boolean
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.trilha_liberacoes l set
    assistido_em = coalesce(l.assistido_em, now()),
    resposta = case when nullif(btrim(coalesce(p_resposta, '')), '') is null then l.resposta else left(btrim(p_resposta), 2000) end,
    respondido_em = case when nullif(btrim(coalesce(p_resposta, '')), '') is null then l.respondido_em else now() end
  from public.vocacionados v
  where v.token = p_token and v.status in ('ativo','espera') and l.vocacionado_id = v.id and l.video_id = p_video;
  get diagnostics n = row_count;
  return n = 1;
end $$;

grant execute on function public.trilha_info(uuid) to anon, authenticated;
grant execute on function public.trilha_assisti(uuid, uuid, text) to anon, authenticated;
