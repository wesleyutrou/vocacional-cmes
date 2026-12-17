// Envia a chave Pix pelo WhatsApp para quem vai pagar depois, e registra o envio na ficha.
import { useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { linkWhatsApp, mensagemPix } from '../lib/config.js';
import { pixCopiaECola, pixPronto, qrPronto } from '../lib/pix.js';

export default function BotaoPix({ v, valor, quem, aoEnviar, rotulo = 'Enviar a chave Pix pelo WhatsApp', className = 'btn sm primary' }) {
  const [erro, setErro] = useState('');
  if (!pixPronto()) return <span className="small muted">A chave Pix ainda não foi cadastrada no sistema.</span>;
  async function enviar() {
    setErro('');
    const texto = mensagemPix({ nome: v.nome, valor, copiaECola: qrPronto() ? pixCopiaECola(valor) : '' });
    window.open(linkWhatsApp(v.whatsapp, texto), '_blank');
    const pf = v.pre_ficha || {};
    const { error } = await supabase.from('vocacionados').update({ pre_ficha: { ...pf, pix_enviado_em: new Date().toISOString(), pix_enviado_por: quem || '' } }).eq('id', v.id);
    if (error) return setErro('A mensagem abriu, mas não deu para registrar o envio. Tente de novo.');
    aoEnviar?.();
  }
  return (
    <>
      <button type="button" className={className} onClick={enviar}>{rotulo}</button>
      {erro && <span className="small" style={{ color: 'var(--fire)' }}>{erro}</span>}
    </>
  );
}
