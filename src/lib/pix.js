// Pix "copia e cola" e QR Code com valor fixo (BR Code estático do Banco Central).
// Só funciona quando a chave, o nome do recebedor e a cidade estão preenchidos em config.js.
import { PASTORAL } from './config.js';

export const pixDefinido = (v) => !!v && !/TROCAR|0000-0000/.test(v);
export const pixPronto = () => pixDefinido(PASTORAL.pix);
// o QR precisa também do nome e da cidade de quem recebe, como estão no banco
export const qrPronto = () => pixPronto() && pixDefinido(PASTORAL.pixRecebedor) && pixDefinido(PASTORAL.pixCidade);

const campo = (id, valor) => `${id}${String(valor.length).padStart(2, '0')}${valor}`;
const limpa = (t, max) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 ]/g, '').toUpperCase().trim().slice(0, max);

function crc16(texto) {
  let crc = 0xffff;
  for (let i = 0; i < texto.length; i++) {
    crc ^= texto.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

// valor em reais (número). Devolve o texto do "Pix copia e cola".
export function pixCopiaECola(valor, { chave = PASTORAL.pix, recebedor = PASTORAL.pixRecebedor, cidade = PASTORAL.pixCidade, id = '***' } = {}) {
  const conta = campo('00', 'br.gov.bcb.pix') + campo('01', chave.trim());
  const corpo = campo('00', '01') + campo('26', conta) + campo('52', '0000') + campo('53', '986')
    + (valor ? campo('54', Number(valor).toFixed(2)) : '') + campo('58', 'BR')
    + campo('59', limpa(recebedor, 25)) + campo('60', limpa(cidade, 15)) + campo('62', campo('05', id)) + '6304';
  return corpo + crc16(corpo);
}

export async function pixQrDataUrl(valor) {
  const { toDataURL } = await import('qrcode');
  return toDataURL(pixCopiaECola(valor), { margin: 1, width: 360, errorCorrectionLevel: 'M' });
}
