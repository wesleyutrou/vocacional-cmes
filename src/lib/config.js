// =====================================================================
// Ajustes da Pastoral Vocacional. Edite aqui textos, valores e vídeos.
// =====================================================================

export const PASTORAL = {
  nome: 'Pastoral Vocacional · Carmelitas Mensageiros do Espírito Santo',
  whatsappVocacional: '(11) 00000-0000', // TROCAR pelo número oficial
  pix: 'TROCAR: chave PIX da Associação',
  // para o QR Code do Pix: o nome e a cidade de quem recebe, como estão cadastrados no banco
  pixRecebedor: 'TROCAR: nome do recebedor do Pix',
  pixCidade: 'TROCAR: cidade do recebedor',
  enderecoSitio: 'Rua Tadao Inoue, 1863 · Colônia (Zona Sul) · São Paulo/SP · CEP 04875-005',
  enderecoMapa: 'Rua Tadao Inoue, 1863 - Colônia, São Paulo - SP, 04875-005', // o mesmo, no formato que o Google Maps e o Waze entendem
  // Contribuição do encontro, como aparece na Ficha 2. O valor do encontro cadastrado em Encontros
  // tem prioridade; este é só o valor usado quando o encontro não tem valor. CONFIRMAR os R$ 90.
  contribuicao: {
    valor: 90,
    texto: 'Esse valor ajuda a cobrir os custos do encontro: a sua hospedagem e a alimentação nos dias em que você estiver no sítio.',
    video: '', // link do vídeo que explica a contribuição (quando existir)
  },
};

// Os 9 blocos do verso da folha (conversa com o acompanhador)
export const BLOCOS = [
  { nome: 'Família', pergunta: 'Fé da família, relação com os pais, apoio à vocação' },
  { nome: 'Trabalho e estudos', pergunta: 'Como vive hoje, o que deixaria para trás' },
  { nome: 'Fé e vida de oração', pergunta: 'De onde vem a fé, oração pessoal, espiritualidade, sacramentos' },
  { nome: 'Primeiros sinais e motivações', pergunta: 'Quando e como sentiu o chamado; por que quer ser religioso' },
  { nome: 'Sacerdócio e outras congregações', pergunta: 'Deseja ser padre? Acompanhamentos anteriores' },
  { nome: 'Dificuldades', pergunta: 'Dívida, filho ou outro impedimento; como superar' },
  { nome: 'Afetividade', pergunta: 'Matrimônio, desejo de filhos, namoro, relacionamentos' },
  { nome: 'Amizades e convivência', pergunta: 'Como convive com os outros, grupos de amizade' },
  { nome: 'Saúde', pergunta: 'Física, mental, tratamentos, saúde na família' },
];

// Do 2º encontro em diante a conversa é livre: um bloco só, com o resumo do encontro.
export const BLOCO_LIVRE = { nome: 'Resumo do encontro', pergunta: 'As trilhas, como ele está, como está sendo o processo e o que o frei achar importante' };
export const ROTEIRO_LIVRE = [
  'As trilhas: o que assistiu, o que tocou nele, o que ficou',
  'Como ele está; como foi e como está sendo o processo',
  'Alguma observação que o frei ache importante',
];

// Como o jovem chega ao sítio → vídeo-guia (links não listados do YouTube)
export const CHEGADAS = [
  // "partida": de onde o Google Maps traça a rota até o sítio (sem partida, usa a localização do celular)
  { id: 'congonhas', nome: 'Aeroporto de Congonhas', partida: 'Aeroporto de Congonhas, São Paulo - SP', video: '' },
  { id: 'guarulhos', nome: 'Aeroporto de Guarulhos', partida: 'Aeroporto Internacional de Guarulhos, Guarulhos - SP', video: '' },
  { id: 'tiete', nome: 'Rodoviária Tietê', partida: 'Terminal Rodoviário Tietê, São Paulo - SP', video: '' },
  { id: 'barrafunda', nome: 'Rodoviária Barra Funda', partida: 'Terminal Rodoviário Barra Funda, São Paulo - SP', video: '' },
  { id: 'jabaquara', nome: 'Rodoviária Jabaquara', partida: 'Terminal Rodoviário Jabaquara, São Paulo - SP', video: '' },
  { id: 'carro', nome: 'Vou de carro ou carona', video: '' },
  { id: 'sp', nome: 'Moro em São Paulo (transporte público)', video: '' },
];

export const COMO_CONHECEU = ['Instagram', 'YouTube', 'Site', 'Feira vocacional', 'Indicação de amigo ou parente', 'Paróquia ou padre', 'Outro'];

export const MOTIVOS_AUSENCIA = ['Trabalho', 'Saúde', 'Família', 'Custo da viagem', 'Não avisou', 'Outro'];

export const MOTIVOS_SAIDA = [
  'Foi para o seminário diocesano ou outra congregação',
  'Casamento ou namoro',
  'Trabalho ou estudos',
  'Família',
  'Não é o momento',
  'Dispensa após discernimento da equipe',
  'Ingressou no Instituto',
  'Outro',
];

export const TIPOS_ATENDIMENTO = {
  encontro: 'Atendimento do encontro',
  experiencia: 'Atendimento na experiência vocacional',
  online: 'Atendimento online',
  whatsapp: 'Conversa pelo WhatsApp',
};

export const PAPEIS = {
  acompanhador: 'Acompanhador',
  superior: 'Superior (visão geral)',
  secretario: 'Secretário (visão geral)',
  admin: 'Administrador',
};

// O primeiro nome para cumprimentar, sem título na frente ("Frei Fulano" → "Fulano"). Vazio se não sobrar nome.
const TITULOS = /^(frei|fr|padre|pe|pr|dom|irm[aã]o|ir|di[aá]cono|sr|sra|seminarista|sem)\.?$/i;
export function primeiroNome(nome) {
  return (nome || '').trim().split(/\s+/).find((p) => p && !TITULOS.test(p)) || '';
}

const dt = (d) => (d ? new Date(d + 'T12:00:00').toLocaleDateString('pt-BR') : '');

const cumprimento = (nome) => { const n = primeiroNome(nome); return `A Paz de Jesus${n ? `, ${n}` : ''}! 🙏`; };
export const reais = (v) => `R$ ${Number(v).toFixed(2).replace('.', ',')}`;
// o valor da contribuição: o do encontro, ou o padrão de PASTORAL.contribuicao (o mesmo que a Ficha 2 mostra)
export const valorContribuicao = (encontro) => Number(encontro?.valor_contribuicao) || PASTORAL.contribuicao.valor;

// O que falta antes de mandar a mensagem de aprovação (a equipe vê na Triagem, antes de aprovar)
export function pendenciasMensagem(encontro) {
  const p = [];
  if (!encontro) p.push('A data do próximo encontro ainda não está definida: cadastre (ou abra) o encontro em Encontros. Sem ela, a mensagem vai com “data a confirmar”.');
  else if (!encontro.valor_contribuicao) p.push(`A contribuição deste encontro não está definida em Encontros: a mensagem e a Ficha 2 vão usar o valor padrão, ${reais(PASTORAL.contribuicao.valor)}.`);
  return p;
}

// Mensagem de aprovação enviada pelo WhatsApp (com o link único da pré-ficha)
export function mensagemAprovacao({ nome, encontro, link }) {
  const quando = encontro ? `${encontro.titulo}: ${dt(encontro.data_inicio)} a ${dt(encontro.data_fim)}` : 'próximo encontro vocacional (data a confirmar)';
  return `${cumprimento(nome)}

Sua inscrição no Vocacional CMES foi aprovada. Ficamos muito felizes!

📅 ${quando} · em São Paulo, capital
📍 Sítio dos Freis Carmelitas Mensageiros do E.S. · ${PASTORAL.enderecoSitio}
💰 Contribuição: ${reais(valorContribuicao(encontro))}. Ela ajuda a cobrir a sua hospedagem e a alimentação nos dias do encontro. Você pode pagar pelo PIX já na ficha, ou depois, mandando o comprovante aqui.

👉 Agora complete sua ficha, confirme sua presença e veja como chegar ao sítio, neste link:
${link}

Estamos rezando por você!
Pastoral Vocacional – CMES`;
}

// Mensagem de acolhimento para quem não pode seguir agora
export function mensagemAcolhimento({ nome, motivo }) {
  return `${cumprimento(nome)}

Agradecemos de coração o seu desejo de caminhar conosco. Recebemos sua inscrição com muito carinho.

Neste momento não é possível iniciar o processo vocacional no nosso Instituto${motivo ? ` (${motivo.toLowerCase()})` : ''}. Isso não diminui em nada o chamado que Deus coloca no seu coração.

Se quiser, um frei pode conversar com você e indicar outros caminhos para viver e discernir sua vocação. É só responder esta mensagem.

Rezamos por você.
Pastoral Vocacional – CMES`;
}

// Mensagem com a chave Pix para quem escolheu "Vou pagar depois" na Ficha 2
export function mensagemPix({ nome, valor, copiaECola }) {
  return `${cumprimento(nome)}

Para a contribuição do encontro vocacional (${reais(valor)}), aqui está a chave Pix:

${PASTORAL.pix}
${copiaECola ? `
Se preferir, use o Pix copia e cola (o valor já vem preenchido):
${copiaECola}
` : ''}
Depois de pagar, mande o comprovante aqui mesmo. Obrigado!
Pastoral Vocacional – CMES`;
}

// quem disse "Vou pagar depois" e ainda não recebeu a chave Pix nem pagou
export const precisaPix = (v) => !!(v?.presenca_confirmada && v.pre_ficha?.pagar_agora === 'nao' && !v.pre_ficha?.pagamento_confirmado && !v.comprovante_path && !v.pre_ficha?.pix_enviado_em);

export function linkWhatsApp(numero, texto) {
  let n = String(numero || '').replace(/\D/g, '');
  if (n.length <= 11) n = '55' + n;
  return `https://wa.me/${n}?text=${encodeURIComponent(texto)}`;
}

export { dt };
