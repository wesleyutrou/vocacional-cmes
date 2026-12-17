import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase.js';
import { dt } from '../../lib/config.js';
import { Link } from 'react-router-dom';
import { useAuth } from '../../lib/auth.jsx';

export default function Encontros() {
  const { gestor } = useAuth();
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
  const [aviso, setAviso] = useState('');
  // abrir/fechar: fechado, o encontro some da Ficha 2, das mensagens de aprovação e da tela do acompanhador
  async function alternar(e) {
    setAviso('');
    const aberto = e.aberto === false;
    const { error } = await supabase.from('encontros').update({ aberto }).eq('id', e.id);
    if (error) return setAviso(/aberto/.test(error.message || '') ? 'Para abrir e fechar encontros, falta rodar o arquivo supabase/ajustes-triagem.sql no Supabase (uma vez).' : 'Não foi possível mudar agora. Tente de novo.');
    carregar();
  }
  async function apagar(id) {
    if (confirmar !== id) return setConfirmar(id);
    await supabase.from('encontros').delete().eq('id', id); setConfirmar(null); carregar();
  }

  return (
    <div className="stack">
      <h1>Encontros</h1>
      <p className="muted">Cadastre as datas do ano. O app usa o próximo encontro <b>aberto</b> para a Ficha 2, as mensagens do WhatsApp e a tela do acompanhador. Feche um encontro para que ele deixe de aparecer.</p>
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
        {aviso && <div className="note warn">{aviso}</div>}
        {lista.length === 0 && <span className="muted">Nenhuma data cadastrada.</span>}
        {lista.map((e) => {
          const passou = e.data_fim < new Date().toISOString().slice(0, 10);
          const aberto = e.aberto !== false;
          return (
            <div key={e.id} className={'enc-linha' + (aberto && !passou ? '' : ' enc-linha--off')}>
              <span className="enc-linha__txt">
                <b>{e.titulo}</b>{' '}
                {passou ? <span className="pill gray">Já aconteceu</span> : aberto ? <span className="pill ok">Aberto</span> : <span className="pill gray">Fechado</span>}
                <br /><span className="small muted">{dt(e.data_inicio)}{e.data_fim !== e.data_inicio ? ` a ${dt(e.data_fim)}` : ''} · {e.valor_contribuicao ? `R$ ${Number(e.valor_contribuicao).toFixed(2).replace('.', ',')}` : 'contribuição não definida'}</span>
              </span>
              <span className="enc-linha__acoes">
                {gestor && e.tipo === 'encontro' && <Link className="btn sm" to={`/imprimir-encontro/${e.id}`}>Imprimir fichas</Link>}
                {!passou && <button className="btn sm" onClick={() => alternar(e)}>{aberto ? 'Fechar' : 'Abrir'}</button>}
                <button className="btn sm danger" onClick={() => apagar(e.id)} aria-label={`Apagar ${e.titulo}`}>{confirmar === e.id ? 'Confirmar exclusão' : 'Apagar'}</button>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
