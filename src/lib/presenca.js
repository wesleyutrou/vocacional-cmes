import { supabase } from './supabase.js';

// Presença no encontro: a secretaria marca na chegada; se ela ainda não marcou,
// o próprio acompanhador marca. Uma linha por jovem e encontro (unique no banco).
export async function marcarPresenca(vocacionadoId, encontroId, presente, motivo = null) {
  const { error } = await supabase.from('presencas').upsert(
    { vocacionado_id: vocacionadoId, encontro_id: encontroId, presente, motivo: presente ? null : motivo || null },
    { onConflict: 'vocacionado_id,encontro_id' },
  );
  if (error) throw new Error('Não foi possível salvar a presença. Confira a internet e tente de novo.');
}

export async function desmarcarPresenca(vocacionadoId, encontroId) {
  const { error } = await supabase.from('presencas').delete().eq('vocacionado_id', vocacionadoId).eq('encontro_id', encontroId);
  if (error) throw new Error('Não foi possível desfazer. Tente de novo.');
}

export async function carregarPresencas(encontroId) {
  const { data } = await supabase.from('presencas').select('vocacionado_id,presente,motivo').eq('encontro_id', encontroId);
  const m = {};
  (data || []).forEach((p) => { m[p.vocacionado_id] = p; });
  return m;
}
