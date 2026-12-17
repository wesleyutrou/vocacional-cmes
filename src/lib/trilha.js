// Trilha de vídeos: o link pessoal, as mensagens prontas de WhatsApp e a leitura do link do vídeo.
// Nada é enviado sozinho: o acompanhador copia a mensagem ou abre o WhatsApp e decide.

// o mesmo token do link pessoal da pré-ficha
export const linkTrilha = (token) => `${window.location.origin}${window.location.pathname}#/trilha/${token}`;

const primeiro = (nome) => (nome || '').trim().split(/\s+/)[0] || '';

export function mensagemLiberacao({ nome, titulo, link }) {
  return `A Paz de Jesus, ${primeiro(nome)}! Liberei o próximo vídeo da sua trilha: ${titulo}. Assista com calma e, se quiser, anote o que ficou para conversarmos no próximo encontro: ${link}`;
}

// lembrete gentil: o frei decide se manda ou se espera
export function mensagemLembrete({ nome, titulo, link }) {
  return `A Paz de Jesus, ${primeiro(nome)}! Passando só para lembrar do vídeo da sua trilha, ${titulo}, quando você puder, com calma: ${link}`;
}

// YouTube (watch, youtu.be, shorts, embed) → id; senão, um arquivo de vídeo direto
export function lerVideo(url) {
  const u = (url || '').trim();
  if (!u) return null;
  const m = u.match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/);
  if (m) return { tipo: 'youtube', id: m[1] };
  if (/^https?:\/\//.test(u)) return { tipo: 'arquivo', url: u };
  return null;
}

export const diasDesde = (iso) => (iso ? Math.floor((Date.now() - new Date(iso).getTime()) / 864e5) : 0);
export const data = (iso) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '');

// a capa do vídeo (só do YouTube; um .mp4 não tem capa pronta)
export function capa(url) {
  const v = lerVideo(url);
  return v?.tipo === 'youtube' ? `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg` : null;
}
