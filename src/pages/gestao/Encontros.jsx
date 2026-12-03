import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase.js';
import { dt } from '../../lib/config.js';

export default function Encontros() {
  const [lista, setLista] = useState([]);
  const [f, setF] = useState({ tipo: 'encontro', titulo: 'Encontro Vocacional' });
  const [erro, setErro] = useState('');
  const ano = new Date().getFullYear();

  const carregar = () => supabase.from('encontros').select('*').gte('data_fim', `${ano - 1}-01-01`).order('data_inicio').then(({ data }) => setLista(data || []));
  useEffect(() => { carregar(); }, []); // eslint-disable-line
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function salvar(e) {
    e.preventDefault(); setErro('');
    if (!f.data_inicio) return setErro('Informe a data de início.');
    const { error } = await supabase.from('encontros').insert({
      titulo: f.titulo.trim(), tipo: f.tipo, data_inicio: f.data_inicio, data_fim: f.data_fim || f.data_inicio,
      valor_contribuicao: f.valor ? Number(String(f.valor).replace(',', '.')) : null,
    });
    if (error) return setErro('Não foi possível salvar.');
    setF({ tipo: 'encontro', titulo: 'Encontro Vocacional' }); carregar();
  }
  const [confirmar, setConfirmar] = useState(null);
  async function apagar(id) {
    if (confirmar !== id) return setConfirmar(id);
    await supabase.from('encontros').delete().eq('id', id); setConfirmar(null); carregar();
  }

  return (
    <div className="stack">
      <h1>Calendário</h1>
      <p className="muted">Cadastre as datas do ano. O app usa o próximo encontro para a tela do acompanhador e para as mensagens do WhatsApp.</p>
      <form className="card stack" onSubmit={salvar}>
        <div className="grid2">
          <label className="f">Tipo<select className="i" value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value, titulo: e.target.value === 'opcao_vida' ? 'Retiro Opção de Vida' : e.target.value === 'encontro' ? 'Encontro Vocacional' : '' })}>
            <option value="encontro">Encontro vocacional</option><option value="opcao_vida">Retiro Opção de Vida</option><option value="outro">Outro</option></select></label>
          <label className="f">Título<input className="i" required value={f.titulo} onChange={set('titulo')} /></label>
        </div>
        <div className="grid2">
          <label className="f">Início<input className="i" type="date" value={f.data_inicio || ''} onChange={set('data_inicio')} /></label>
          <label className="f">Fim<input className="i" type="date" value={f.data_fim || ''} onChange={set('data_fim')} /></label>
        </div>
        <label className="f">Contribuição (R$)<input className="i" inputMode="decimal" placeholder="90,00" value={f.valor || ''} onChange={set('valor')} /></label>
        {erro && <div className="note warn">{erro}</div>}
        <button className="btn primary">Adicionar data</button>
      </form>
      <div className="card list">
        {lista.length === 0 && <span className="muted">Nenhuma data cadastrada.</span>}
        {lista.map((e) => (
          <div key={e.id} className="row" style={{ justifyContent: 'space-between' }}>
            <span><b>{e.titulo}</b><br /><span className="small muted">{dt(e.data_inicio)}{e.data_fim !== e.data_inicio ? ` a ${dt(e.data_fim)}` : ''}{e.valor_contribuicao ? ` · R$ ${Number(e.valor_contribuicao).toFixed(2).replace('.', ',')}` : ''}</span></span>
            <button className="btn sm danger" onClick={() => apagar(e.id)} aria-label={`Apagar ${e.titulo}`}>{confirmar === e.id ? 'Confirmar exclusão' : 'Apagar'}</button>
          </div>
        ))}
      </div>
    </div>
  );
}
