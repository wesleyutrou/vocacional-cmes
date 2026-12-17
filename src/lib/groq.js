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
  const { data, error } = await supabase.functions.invoke('groq', { body });
  if (!error) return data;
  const r = error.context;
  if (r && typeof r.json === 'function') {
    if (r.status === 404) throw new Error('A função do servidor (Edge Function “groq”) ainda não está instalada no Supabase.');
    const j = await r.json().catch(() => null);
    throw new Error(j?.erro || 'Algo falhou no servidor. Tente de novo.');
  }
  throw new Error('Sem conexão com o servidor. Confira a internet e tente de novo.');
}

export const testarGroq = () => chamar({ acao: 'testar' });

// Envia o áudio-resumo do frei e recebe { transcricao, blocos: [{ bloco, texto }] }.
export function resumirAudio(arquivo, nome) {
  const fd = new FormData();
  fd.append('audio', arquivo, nome || arquivo.name || 'resumo.webm');
  return chamar(fd);
}
