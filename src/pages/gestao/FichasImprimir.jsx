// Fichas: onde a secretaria imprime as folhas de acompanhamento.
// 1) escolhe o encontro (e abre ou fecha as confirmações dele);
// 2) imprime de uma vez as fichas de todos que vão; ou
// 3) imprime a ficha de um jovem só, pela lista.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase.js';
import { encontroDasConfirmacoes } from '../../lib/encontros.js';
import { dt } from '../../lib/config.js';

const hoje = () => new Date().toISOString().slice(0, 10);

export default function FichasImprimir() {
  const [encs, setEncs] = useState(null);
  const [atual, setAtual] = useState(null);
  const [sel, setSel] = useState('');
  const [vs, setVs] = useState([]);
  const [nomes, setNomes] = useState({});
  const [pres, setPres] = useState(new Set());
  const [busca, setBusca] = useState('');
  const [soVao, setSoVao] = useState(false);
  const [aviso, setAviso] = useState('');

  async function carregarEncs() {
    const [{ data }, a] = await Promise.all([
      supabase.from('encontros').select('*').eq('tipo', 'encontro').order('data_inicio', { ascending: false }).limit(24),
      encontroDasConfirmacoes(),
    ]);
    setEncs(data || []);
    setAtual(a);
    setSel((s) => s || a?.id || (data || []).find((e) => e.data_fim >= hoje())?.id || data?.[0]?.id || '');
  }
  useEffect(() => {
    carregarEncs();
    Promise.all([
      supabase.from('vocacionados').select('id,nome,cidade,status,acompanhador_id,presenca_confirmada,pre_ficha_em').in('status', ['ativo', 'espera']).order('nome'),
      supabase.from('profiles').select('id,nome'),
    ]).then(([{ data: v }, { data: p }]) => { setVs(v || []); setNomes(Object.fromEntries((p || []).map((x) => [x.id, x.nome]))); });
  }, []);
  useEffect(() => {
    if (!sel) return;
    supabase.from('presencas').select('vocacionado_id').eq('encontro_id', sel).eq('presente', true)
      .then(({ data }) => setPres(new Set((data || []).map((x) => x.vocacionado_id))));
  }, [sel]);

  const enc = (encs || []).find((e) => e.id === sel);
  const ehAtual = atual?.id === sel;
  const vai = (v) => pres.has(v.id) || (ehAtual && v.presenca_confirmada);
  const vao = vs.filter(vai);
  const lista = useMemo(() => {
    const b = busca.trim().toLowerCase();
    return vs.filter((v) => (!soVao || vai(v)) && (!b || v.nome.toLowerCase().includes(b) || (v.cidade || '').toLowerCase().includes(b) || (nomes[v.acompanhador_id] || '').toLowerCase().includes(b)));
  }, [vs, busca, soVao, pres, ehAtual, nomes]); // eslint-disable-line react-hooks/exhaustive-deps

  async function alternar() {
    setAviso('');
    const aberto = enc.aberto === false;
    const { error } = await supabase.from('encontros').update({ aberto }).eq('id', enc.id);
    if (error) return setAviso(/aberto/.test(error.message || '') ? 'Para abrir e fechar encontros, falta rodar o arquivo supabase/ajustes-triagem.sql no Supabase (uma vez).' : 'Não foi possível mudar agora. Tente de novo.');
    carregarEncs();
  }

  if (encs === null) return <p className="muted">Carregando…</p>;
  const passou = enc && enc.data_fim < hoje();
  const aberto = enc && enc.aberto !== false;

  return (
    <div className="stack">
      <div>
        <h1>Fichas</h1>
        <p className="muted small">Para imprimir as folhas de acompanhamento: as de todos que vão ao encontro, de uma vez, ou a de um jovem só. Para corrigir algum dado antes de imprimir, use ✎ Editar.</p>
      </div>

      <div className="card stack" style={{ gap: 10 }}>
        <b>1. Qual encontro?</b>
        {!encs.length ? <span className="muted">Nenhum encontro cadastrado. <Link to="/encontros">Cadastrar em Encontros</Link></span> : (
          <>
            <select className="i" value={sel} onChange={(e) => setSel(e.target.value)} aria-label="Encontro">
              {encs.map((e) => <option key={e.id} value={e.id}>{e.titulo} · {dt(e.data_inicio)}</option>)}
            </select>
            {enc && (
              <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                {passou ? <span className="pill gray">Já aconteceu</span>
                  : aberto ? <span className="pill ok">✓ Aberto · recebendo confirmações</span>
                  : <span className="pill warn">Fechado · sem novas confirmações</span>}
                {!passou && <button className="btn sm" onClick={alternar}>{aberto ? 'Fechar encontro' : 'Abrir encontro'}</button>}
              </div>
            )}
            {aviso && <div className="note warn">{aviso}</div>}
            {enc && !passou && !ehAtual && <span className="small muted">As confirmações da Ficha 2 valem para o próximo encontro aberto{atual ? ` (${atual.titulo})` : ''}. Para este, contam só os marcados na lista de presença.</span>}
          </>
        )}
      </div>

      {enc && (
        <div className="card stack" style={{ gap: 8 }}>
          <b>2. Imprimir as fichas de todos que vão</b>
          <span className="small muted">{vao.length} {vao.length === 1 ? 'jovem' : 'jovens'}: {ehAtual ? 'quem confirmou presença na Ficha 2 ou foi marcado presente' : 'quem foi marcado presente na lista de presença'}. Saem agrupadas por acompanhador; na próxima tela dá para tirar alguém.</span>
          {vao.length
            ? <Link className="btn primary" style={{ alignSelf: 'flex-start' }} to={`/imprimir-encontro/${enc.id}`}>🖨 Imprimir as fichas de todos que vão ({vao.length})</Link>
            : <span className="note">Ninguém confirmado ainda para este encontro.</span>}
        </div>
      )}

      <div className="card stack" style={{ gap: 8 }}>
        <b>3. Editar ou imprimir a ficha de um jovem</b>
        <div className="row" style={{ gap: 8, alignItems: 'center' }}>
          <input className="i" style={{ flex: '1 1 220px' }} type="search" placeholder="Buscar por nome, cidade ou acompanhador" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar jovem" />
          {enc && <label className="check small"><input type="checkbox" checked={soVao} onChange={(e) => setSoVao(e.target.checked)} /> Só quem vai</label>}
        </div>
        {!lista.length && <span className="muted small">Ninguém encontrado.</span>}
        <div className="stack" style={{ gap: 0 }}>
          {lista.map((v) => (
            <div key={v.id} className="item row" style={{ justifyContent: 'space-between', gap: 8 }}>
              <span>
                <b>{v.nome}</b>
                <span className="small muted"> · {nomes[v.acompanhador_id] || 'sem acompanhador'}{v.cidade ? ` · ${v.cidade}` : ''}</span>
                {' '}{pres.has(v.id) ? <span className="pill ok">Presente</span> : ehAtual && v.presenca_confirmada ? <span className="pill info">Confirmou</span> : null}
              </span>
              <span className="row" style={{ gap: 6 }}>
                <Link className="btn sm" to={`/vocacionado/${v.id}?editar=1`} aria-label={`Editar a ficha de ${v.nome}`}>✎ Editar</Link>
                <Link className="btn sm" to={`/imprimir/${v.id}`} aria-label={`Imprimir a ficha de ${v.nome}`}>🖨 Imprimir</Link>
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
