import { supabase } from './supabase.js';

const hoje = () => new Date().toISOString().slice(0, 10);

// Encontro acontecendo hoje, ou o próximo ABERTO (um encontro fechado em Encontros é pulado); e o número dele no ano.
// O filtro "aberto" é feito aqui, e não na consulta, para funcionar também em banco ainda sem a coluna.
export async function encontroAtual() {
  const { data } = await supabase.from('encontros').select('*').eq('tipo', 'encontro')
    .gte('data_fim', hoje()).order('data_inicio').limit(10);
  const e = (data || []).find((x) => x.aberto !== false) || null;
  if (!e) return null;
  const ano = e.data_inicio.slice(0, 4);
  const { count } = await supabase.from('encontros').select('id', { count: 'exact', head: true })
    .eq('tipo', 'encontro').gte('data_inicio', ano + '-01-01').lte('data_inicio', e.data_inicio);
  return { ...e, numero: count || 1, hoje: e.data_inicio <= hoje() && e.data_fim >= hoje() };
}

export async function proximasDatas(limite = 6) {
  const { data } = await supabase.from('encontros').select('*').gte('data_fim', hoje()).order('data_inicio').limit(limite);
  return data || [];
}
