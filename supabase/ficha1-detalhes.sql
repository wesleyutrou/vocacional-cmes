-- Ficha 1: o detalhe do ensino médio (quando conclui, ou por que parou).
-- Rodar uma vez no SQL Editor do Supabase. Pode rodar de novo sem problema.
-- Enquanto não rodar, o formulário continua gravando a inscrição normalmente, só sem esse detalhe.
alter table public.inscricoes add column if not exists ensino_medio_detalhe text;
notify pgrst, 'reload schema';
