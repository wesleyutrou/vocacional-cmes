// Trilha de vídeos: o link pessoal, as mensagens prontas de WhatsApp e a leitura do link do vídeo.
// Nada é enviado sozinho: o acompanhador toca em "Enviar pelo WhatsApp", o WhatsApp abre com a mensagem pronta e ele envia.
import { primeiroNome } from './config.js';

// o mesmo token do link pessoal da pré-ficha; com o vídeo, o link abre direto nele (e cada envio tem o seu link)
export const linkTrilha = (token, video) => `${window.location.origin}${window.location.pathname}#/trilha/${token}${video ? `/${video}` : ''}`;

const primeiro = (nome) => primeiroNome(nome);
const ola = (nome) => `A Paz de Jesus${primeiro(nome) ? `, ${primeiro(nome)}` : ''}!`;

// a trilha não carregou: quase sempre é o supabase/trilha.sql que ainda não foi rodado no Supabase
export const avisoTrilha = (erro) => (!erro ? '' : /trilha_|schema cache|does not exist|PGRST20/.test(`${erro.code} ${erro.message}`)
  ? 'A trilha ainda não está instalada no banco: falta rodar o arquivo supabase/trilha.sql no Supabase (SQL Editor, uma vez). Sem ele, os vídeos não aparecem e não dá para liberar.'
  : 'Não foi possível carregar a trilha agora. Confira a internet e tente de novo.');

export function mensagemLiberacao({ nome, titulo, link }) {
  return `${ola(nome)} 🙏 Liberei o próximo vídeo da sua trilha vocacional: *${titulo}*.

Toque no link para assistir. No fim, marque "Assisti" e, se quiser, escreva o que ficou para você, para conversarmos no próximo encontro:
${link}`;
}

// lembrete gentil: o frei decide se manda ou se espera
export function mensagemLembrete({ nome, titulo, link }) {
  return `${ola(nome)} Passando só para lembrar do vídeo da sua trilha, *${titulo}*, quando você puder, com calma:
${link}`;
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
