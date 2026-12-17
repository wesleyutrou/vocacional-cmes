import { useNavigate } from 'react-router-dom';

// "← Voltar" no alto das telas abertas a partir de uma lista: volta para onde a pessoa estava
// (ou para `para`, se a tela foi aberta direto por um link)
export default function Voltar({ para = '/', rotulo = 'Voltar' }) {
  const nav = useNavigate();
  const temHistorico = typeof window !== 'undefined' && window.history.state && window.history.state.idx > 0;
  return (
    <button type="button" className="voltar noprint" onClick={() => (temHistorico ? nav(-1) : nav(para))}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
      {rotulo}
    </button>
  );
}
