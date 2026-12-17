import { supabase } from './supabase.js';

// Integração com a Groq. A chave NUNCA volta para o navegador:
// ela é gravada no Vault do Supabase e só a Edge Function "groq" a usa.

export async function estadoGroq() {
  const { data } = await supabase.from('integracoes').select('*').eq('nome', 'groq').maybeSingle();
  return data;
}

export async function groqPronta() {
  const { data, error } = await supabase.rpc('integracao_pronta', { p_nome: 'groq' });
  return !error && data === true;
}

export async function guardarChave(chave) {
  const { error } = await supabase.rpc('salvar_chave_integracao', { p_nome: 'groq', p_chave: chave });
  if (error) throw new Error(/não parece completa/i.test(error.message) ? 'Essa chave não parece completa. Copie de novo, inteira.' : 'Não foi possível guardar a chave.');
}

export async function removerChave() {
  const { error } = await supabase.rpc('remover_chave_integracao', { p_nome: 'groq' });
  if (error) throw new Error('Não foi possível remover a chave.');
}

async function chamar(body) {
  let data, error;
  try { ({ data, error } = await supabase.functions.invoke('groq', { body })); }
  catch { throw new Error('Sem conexão com o servidor. Confira a internet e tente de novo.'); }
  if (!error) return data;
  const r = error.context;
  if (r && typeof r.json === 'function') {
    if (r.status === 404) throw new Error('A função do servidor (Edge Function “groq”) ainda não está instalada no Supabase. Avise a secretaria: Integrações → Testar mostra o que falta.');
    const j = await r.json().catch(() => null);
    if (r.status === 401) throw new Error('Sua sessão expirou. Saia e entre de novo no sistema; o áudio continua aqui.');
    if (r.status === 546 || r.status === 504) throw new Error(`O servidor estourou o tempo ou a memória (código ${r.status}). Tente de novo; se repetir, grave um resumo mais curto.`);
    throw new Error(j?.erro ? `${j.erro} (código ${r.status})` : `Algo falhou no servidor (código ${r.status}). Tente de novo.`);
  }
  // a função não respondeu: costuma ser função não publicada (bloqueio de CORS) ou internet
  throw new Error('Não foi possível falar com a função do servidor (Edge Function “groq”). Confira a internet; se a internet estiver boa, a função pode não estar publicada no Supabase: Integrações → Testar mostra.');
}

export const testarGroq = () => chamar({ acao: 'testar' });

// Envia o áudio-resumo do frei e recebe { transcricao, blocos: [{ bloco, texto }] }.
// modo 'livre' (do 2º encontro em diante): volta um bloco só, "Resumo do encontro".
export function resumirAudio(arquivo, nome, modo = 'blocos') {
  const fd = new FormData();
  fd.append('audio', arquivo, nome || arquivo.name || 'resumo.webm');
  fd.append('modo', modo);
  return chamar(fd);
}
