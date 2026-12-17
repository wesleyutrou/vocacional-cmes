// =====================================================================
// Ajustes da Pastoral Vocacional. Edite aqui textos, valores e vídeos.
// =====================================================================

export const PASTORAL = {
  nome: 'Pastoral Vocacional · Carmelitas Mensageiros do Espírito Santo',
  whatsappVocacional: '(11) 00000-0000', // TROCAR pelo número oficial
  pix: 'TROCAR: chave PIX da Associação',
  enderecoSitio: 'Rua Tadao Inoue, 1863 · Colônia (Zona Sul) · São Paulo/SP · CEP 04875-005',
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

// Como o jovem chega ao sítio → vídeo-guia (links não listados do YouTube)
export const CHEGADAS = [
  { id: 'congonhas', nome: 'Aeroporto de Congonhas', video: '' },
  { id: 'guarulhos', nome: 'Aeroporto de Guarulhos', video: '' },
  { id: 'tiete', nome: 'Rodoviária Tietê', video: '' },
  { id: 'barrafunda', nome: 'Rodoviária Barra Funda', video: '' },
  { id: 'jabaquara', nome: 'Rodoviária Jabaquara', video: '' },
  { id: 'carro', nome: 'Moro em São Paulo / vou de carro ou carona', video: '' },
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

const dt = (d) => (d ? new Date(d + 'T12:00:00').toLocaleDateString('pt-BR') : '');

// Mensagem de aprovação enviada pelo WhatsApp (com o link único da pré-ficha)
export function mensagemAprovacao({ nome, encontro, link }) {
  const quando = encontro ? `${encontro.titulo}: ${dt(encontro.data_inicio)} a ${dt(encontro.data_fim)}` : 'próximo encontro vocacional (data a confirmar)';
  const valor = encontro?.valor_contribuicao ? `R$ ${Number(encontro.valor_contribuicao).toFixed(2).replace('.', ',')}` : '[valor]';
  return `A Paz de Jesus, ${nome.split(' ')[0]}! 🙏

Sua inscrição no Vocacional CMES foi aprovada. Ficamos muito felizes!

📅 ${quando}
📍 Sítio dos Freis Carmelitas Mensageiros do E.S. · ${PASTORAL.enderecoSitio}
💰 Contribuição: ${valor} (hospedagem e alimentação)

👉 Agora complete sua ficha, confirme sua presença e veja o vídeo de como chegar ao sítio, neste link:
${link}

Estamos rezando por você!
Pastoral Vocacional – CMES`;
}

// Mensagem de acolhimento para quem não pode seguir agora
export function mensagemAcolhimento({ nome, motivo }) {
  return `A Paz de Jesus, ${nome.split(' ')[0]}! 🙏

Agradecemos de coração o seu desejo de caminhar conosco. Recebemos sua inscrição com muito carinho.

Neste momento não é possível iniciar o processo vocacional no nosso Instituto${motivo ? ` (${motivo.toLowerCase()})` : ''}. Isso não diminui em nada o chamado que Deus coloca no seu coração.

Se quiser, um frei pode conversar com você e indicar outros caminhos para viver e discernir sua vocação. É só responder esta mensagem.

Rezamos por você.
Pastoral Vocacional – CMES`;
}

export function linkWhatsApp(numero, texto) {
  let n = String(numero || '').replace(/\D/g, '');
  if (n.length <= 11) n = '55' + n;
  return `https://wa.me/${n}?text=${encodeURIComponent(texto)}`;
}

export { dt };
