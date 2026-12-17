// Edge Function "groq": o único lugar onde a chave da Groq é usada.
// Roda no servidor do Supabase. O navegador manda o pedido com o login do frei;
// a função confere quem é, pega a chave no Vault (pela service_role) e fala com a Groq.
//
//   { acao: "testar" }            → superior/secretário: confere se a chave funciona
//   multipart com o campo "audio" → equipe: transcreve o áudio-resumo do frei (Whisper)
//                                   e organiza nos 9 blocos da ficha, para revisão humana
//
// O áudio só passa pela memória desta chamada: não é gravado no banco nem no Storage.

const SB_URL = Deno.env.get('SUPABASE_URL')!;
const SB_ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const SB_SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const GROQ = Deno.env.get('GROQ_API_BASE') ?? 'https://api.groq.com/openai/v1';
const MODELO_AUDIO = 'whisper-large-v3';
const MODELO_TEXTO = 'llama-3.3-70b-versatile';
const LIMITE_AUDIO = 25 * 1024 * 1024; // limite de arquivo da Groq no plano gratuito

// Os 9 blocos do verso da folha (iguais a src/lib/config.js: mudou lá, mude aqui).
const BLOCOS = [
  ['Família', 'Fé da família, relação com os pais, apoio à vocação'],
  ['Trabalho e estudos', 'Como vive hoje, o que deixaria para trás'],
  ['Fé e vida de oração', 'De onde vem a fé, oração pessoal, espiritualidade, sacramentos'],
  ['Primeiros sinais e motivações', 'Quando e como sentiu o chamado; por que quer ser religioso'],
  ['Sacerdócio e outras congregações', 'Deseja ser padre? Acompanhamentos anteriores'],
  ['Dificuldades', 'Dívida, filho ou outro impedimento; como superar'],
  ['Afetividade', 'Matrimônio, desejo de filhos, namoro, relacionamentos'],
  ['Amizades e convivência', 'Como convive com os outros, grupos de amizade'],
  ['Saúde', 'Física, mental, tratamentos, saúde na família'],
];

const REGRAS_FREI = `Quem fala no áudio é sempre o frei, contando o atendimento. O jovem não está falando.
- Quando o frei se corrige ("não, me confundi", "errei", "quer dizer", "na verdade", "não é isso", "corrigindo", "deixa eu falar de novo"), o engano foi DO FREI ao gravar, não do jovem.
  Escreva só a versão final e correta, como se o frei tivesse falado certo desde o início. Não registre o que foi corrigido e não diga que houve correção.
  Exemplo. Áudio: "Ele trabalha como pedreiro... não, me confundi, quem é pedreiro é o pai dele; ele trabalha numa padaria."
  Certo: Trabalho e estudos: "Trabalha numa padaria." / Família: "O pai é pedreiro."
  Errado: "Disse que era pedreiro, depois corrigiu e disse que trabalha numa padaria."
- Só registre que o JOVEM mudou de ideia ou se corrigiu quando o frei disser isso claramente (por exemplo: "ele primeiro disse X, depois voltou atrás").
- Ignore hesitações, repetições e frases cortadas do frei ("é...", "como é que fala", "deixa eu ver").
- Escreva sobre o jovem em terceira pessoa ("Mora com a mãe."), sem "o frei disse" nem "o jovem relatou que".`;

const INSTRUCOES = `Você ajuda um frei da Pastoral Vocacional a passar a limpo o áudio-resumo que ELE gravou sozinho, depois de um atendimento com um jovem.
Organize o que o frei disse nos 9 blocos da ficha:
${BLOCOS.map(([n, p], i) => `${i + 1}. ${n}: ${p}`).join('\n')}

Regras:
- Use só o que está na transcrição. Não invente, não deduza, não complete.
- Se um bloco não foi mencionado, deixe o texto vazio ("").
- Português do Brasil, frases curtas, no tom de anotação do próprio frei.
- Não dê opinião, nota nem conclusão sobre a vocação do jovem e não recomende decisões: quem discerne é o frei e a equipe.

${REGRAS_FREI}
Responda só com JSON neste formato: {"blocos": {"Família": "...", "Trabalho e estudos": "...", ...}} usando exatamente os 9 nomes acima.`;

// Do 2º encontro em diante a conversa é livre: um resumo só, sem os 9 blocos.
const INSTRUCOES_LIVRE = `Você ajuda um frei da Pastoral Vocacional a passar a limpo o áudio-resumo que ELE gravou sozinho, depois de um encontro de acompanhamento com um jovem que já está no processo (não é o primeiro encontro).
Escreva um único "Resumo do encontro", em parágrafos curtos, seguindo a ordem em que os assuntos aparecerem. Costumam aparecer:
- as trilhas (vídeos que o jovem assistiu, o que tocou nele, o que ficou);
- como o jovem está, como foi e como está sendo o processo;
- observações que o frei achou importantes.

Regras:
- Use só o que está na transcrição. Não invente, não deduza, não complete. Assunto que não apareceu fica de fora (não escreva "não falou de…").
- Português do Brasil, frases curtas, no tom de anotação do próprio frei.
- Não dê opinião, nota nem conclusão sobre a vocação do jovem e não recomende decisões: quem discerne é o frei e a equipe.

${REGRAS_FREI}
Responda só com JSON neste formato: {"resumo": "..."}`;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const resp = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const servico = { apikey: SB_SERVICE, Authorization: `Bearer ${SB_SERVICE}` };

async function rpc(nome: string, args: Record<string, unknown>) {
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${nome}`, {
    method: 'POST', headers: { ...servico, 'Content-Type': 'application/json' }, body: JSON.stringify(args),
  });
  if (!r.ok) throw new Error(`rpc ${nome}: ${r.status}`);
  return r.json();
}

// Quem está chamando: o login do Supabase + o perfil (papel e acesso liberado).
async function quem(req: Request) {
  const auth = req.headers.get('Authorization') ?? '';
  if (!auth.startsWith('Bearer ')) return null;
  const u = await fetch(`${SB_URL}/auth/v1/user`, { headers: { apikey: SB_ANON, Authorization: auth } });
  if (!u.ok) return null;
  const { id } = await u.json();
  const p = await fetch(`${SB_URL}/rest/v1/profiles?id=eq.${id}&select=papel,ativo`, { headers: servico });
  const [perfil] = p.ok ? await p.json() : [];
  return perfil?.ativo ? perfil as { papel: string } : null;
}

async function testar() {
  const chave = await rpc('ler_chave_integracao', { p_nome: 'groq' });
  if (!chave) return { conectado: false, erro: 'Nenhuma chave guardada.' };
  let erro: string | null = null;
  try {
    const r = await fetch(`${GROQ}/models`, { headers: { Authorization: `Bearer ${chave}` } });
    if (r.status === 401 || r.status === 403) erro = 'A Groq recusou esta chave. Confira se foi copiada inteira ou crie outra.';
    else if (!r.ok) erro = `A Groq respondeu com erro ${r.status}. Tente de novo em alguns minutos.`;
  } catch {
    erro = 'Não foi possível falar com a Groq agora.';
  }
  await rpc('registrar_teste_integracao', { p_nome: 'groq', p_ok: !erro, p_erro: erro });
  return { conectado: !erro, erro };
}

async function resumir(audio: File, livre = false) {
  const chave = await rpc('ler_chave_integracao', { p_nome: 'groq' });
  if (!chave) return resp({ erro: 'A integração com a Groq não está configurada.' }, 409);

  const fd = new FormData();
  fd.append('file', audio, audio.name || 'resumo.webm');
  fd.append('model', MODELO_AUDIO);
  fd.append('language', 'pt');
  fd.append('temperature', '0');
  // vocabulário da Pastoral, para o Whisper acertar a grafia (não muda o sentido do que foi dito)
  fd.append('prompt', 'Áudio-resumo de um frei carmelita sobre o atendimento vocacional de um jovem: família, paróquia, pastoral, crisma, seminário, discernimento, vocação, Carmelitas Mensageiros do Espírito Santo.');
  fd.append('response_format', 'json');
  const t = await fetch(`${GROQ}/audio/transcriptions`, { method: 'POST', headers: { Authorization: `Bearer ${chave}` }, body: fd });
  if (!t.ok) return resp({ erro: `A transcrição falhou (Groq ${t.status}). Tente de novo.` }, 502);
  const transcricao = String((await t.json()).text ?? '').trim();
  if (!transcricao) return resp({ erro: 'Não deu para entender o áudio. Grave de novo, mais perto do celular.' }, 422);

  const c = await fetch(`${GROQ}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODELO_TEXTO,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [{ role: 'system', content: livre ? INSTRUCOES_LIVRE : INSTRUCOES }, { role: 'user', content: `Transcrição do áudio-resumo do frei:\n\n${transcricao}` }],
    }),
  });
  // Se o resumo falhar, a transcrição ainda volta: o frei não perde o que falou.
  let organizado: Record<string, unknown> = {};
  if (c.ok) {
    try {
      const j = JSON.parse((await c.json()).choices?.[0]?.message?.content ?? '{}');
      if (livre) {
        const r = typeof j.resumo === 'string' ? j.resumo.trim() : '';
        return resp({ transcricao, blocos: [{ bloco: 'Resumo do encontro', texto: r }], resumo_ok: !!r });
      }
      organizado = j.blocos ?? {};
    } catch { /* segue vazio */ }
  }
  if (livre) return resp({ transcricao, blocos: [{ bloco: 'Resumo do encontro', texto: '' }], resumo_ok: false });
  const blocos = BLOCOS.map(([nome]) => ({ bloco: nome, texto: typeof organizado[nome] === 'string' ? (organizado[nome] as string).trim() : '' }));
  return resp({ transcricao, blocos, resumo_ok: c.ok });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return resp({ erro: 'Use POST.' }, 405);
  try {
    const perfil = await quem(req);
    if (!perfil) return resp({ erro: 'Entre de novo no sistema.' }, 401);
    const gestor = ['superior', 'secretario'].includes(perfil.papel);

    if ((req.headers.get('Content-Type') ?? '').includes('multipart/form-data')) {
      if (!gestor && perfil.papel !== 'acompanhador') return resp({ erro: 'Sem permissão.' }, 403);
      const form = await req.formData();
      const audio = form.get('audio');
      const livre = form.get('modo') === 'livre';
      if (!(audio instanceof File) || audio.size === 0) return resp({ erro: 'Nenhum áudio recebido.' }, 400);
      if (audio.size > LIMITE_AUDIO) return resp({ erro: 'Áudio grande demais (máximo 25 MB, uns 20 minutos).' }, 413);
      return await resumir(audio, livre);
    }

    const { acao } = await req.json().catch(() => ({}));
    if (acao === 'testar') {
      if (!gestor) return resp({ erro: 'Sem permissão.' }, 403);
      return resp(await testar());
    }
    return resp({ erro: 'Pedido desconhecido.' }, 400);
  } catch (e) {
    console.error(e);
    return resp({ erro: 'Algo falhou no servidor. Tente de novo.' }, 500);
  }
});
