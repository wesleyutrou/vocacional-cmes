// Primeiro encontro × seguimento.
// No 1º encontro a conversa segue os 9 blocos (família, saúde…). Depois que o jovem já passou por um encontro,
// o atendimento é livre: um bloco só, "Resumo do encontro" (trilhas, como ele está, o processo, observações).
import { supabase } from './supabase.js';

const hoje = () => new Date().toISOString().slice(0, 10);

// Devolve o conjunto de jovens (entre os ids) que já passaram pelo 1º encontro, olhando para antes de `encontro`
// (ou de hoje, num atendimento fora de encontro): ficha de encontro já registrada ou presença num encontro anterior.
export async function jaPassaramDoPrimeiro(ids, encontro = null) {
  const set = new Set();
  if (!ids.length) return set;
  const [{ data: ats }, { data: pres }] = await Promise.all([
    supabase.from('atendimentos').select('vocacionado_id,encontro_id,tipo').in('vocacionado_id', ids).eq('finalizado', true).eq('tipo', 'encontro'),
    supabase.from('presencas').select('vocacionado_id,encontro_id').in('vocacionado_id', ids).eq('presente', true),
  ]);
  (ats || []).forEach((a) => { if (!encontro || a.encontro_id !== encontro.id) set.add(a.vocacionado_id); });
  const encIds = [...new Set((pres || []).map((p) => p.encontro_id).filter((e) => !encontro || e !== encontro.id))];
  if (encIds.length) {
    const { data: encs } = await supabase.from('encontros').select('id,data_fim').in('id', encIds);
    const limite = encontro?.data_inicio || hoje();
    const antes = new Set((encs || []).filter((e) => e.data_fim < limite).map((e) => e.id));
    (pres || []).forEach((p) => { if (antes.has(p.encontro_id)) set.add(p.vocacionado_id); });
  }
  return set;
}
