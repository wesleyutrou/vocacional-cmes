// Caixa do Pix na Ficha 2: QR Code com o valor já preenchido, a chave e o "copia e cola".
import { useEffect, useState } from 'react';
import { PASTORAL, reais } from '../lib/config.js';
import { pixCopiaECola, pixQrDataUrl, qrPronto } from '../lib/pix.js';

export default function PixBox({ valor }) {
  const [qr, setQr] = useState('');
  const [copiado, setCopiado] = useState('');
  const comQr = qrPronto();
  useEffect(() => { if (comQr) pixQrDataUrl(valor).then(setQr).catch(() => setQr('')); }, [comQr, valor]);
  const copiar = (t, qual) => navigator.clipboard?.writeText(t).then(() => { setCopiado(qual); setTimeout(() => setCopiado(''), 2000); });

  return (
    <div className="fx-pix">
      <span className="fx-valor__rot">Pix · {reais(valor)}</span>
      {qr && (
        <div className="fx-pix__qr">
          <img src={qr} alt={`QR Code do Pix de ${reais(valor)}`} width="180" height="180" />
          <span className="fx-ajuda">Abra o app do banco, escolha pagar com Pix e aponte a câmera. O valor já vem preenchido.</span>
        </div>
      )}
      <span className="fx-ajuda">Chave Pix</span>
      <code>{PASTORAL.pix}</code>
      <button type="button" className="fx-chip" onClick={() => copiar(PASTORAL.pix, 'chave')}>{copiado === 'chave' ? 'Chave copiada ✓' : 'Copiar a chave'}</button>
      {comQr && (
        <button type="button" className="fx-chip" onClick={() => copiar(pixCopiaECola(valor), 'cc')}>{copiado === 'cc' ? 'Código copiado ✓' : 'Copiar o Pix copia e cola'}</button>
      )}
    </div>
  );
}
