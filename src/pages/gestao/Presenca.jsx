// Lista de presença do dia do encontro, feita pela secretaria na chegada.
// Quem é marcado como "Chegou" já aparece pronto para o atendimento do seu acompanhador.
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase.js';
import { MOTIVOS_AUSENCIA } from '../../lib/config.js';
import { encontroAtual } from '../../lib/encontros.js';
import { carregarPresencas, desmarcarPresenca, marcarPresenca } from '../../lib/presenca.js';
import Avatar from '../../components/Avatar.jsx';

const dt = (d) => new Date(d + 'T12:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

export default function Presenca() {
  const [enc, setEnc] = useState(undefined);
  const [lista, setLista] = useState(null);
  const [equipe, setEquipe] = useState([]);
  const [pres, setPres] = useState({});
  const [busca, setBusca] = useState('');
  const [faltando, setFaltando] = useState(null); // id de quem está marcando falta (escolhendo o motivo)
  const [motivo, setMotivo] = useState('');
  const [ocupado, setOcupado] = useState(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    encontroAtual({ incluirFechado: true }).then(setEnc);
    supabase.from('vocacionados').select('id,nome,cidade,uf,foto_path,status,acompanhador_id,presenca_confirmada')
      .in('status', ['ativo', 'espera']).order('nome').then(({ data }) => setLista(data || []));
    supabase.from('profiles').select('id,nome').then(({ data }) => setEquipe(data || []));
  }, []);
  useEffect(() => { if (enc) carregarPresencas(enc.id).then(setPres); }, [enc]);

  const nomeAc = (id) => equipe.find((e) => e.id === id)?.nome || 'Sem acompanhador';
  const filtrada = useMemo(() => (lista || []).filter((v) => !busca || v.nome.toLowerCase().includes(busca.toLowerCase())), [lista, busca]);
  // quem confirmou na Ficha 2 vem primeiro: é quem a secretaria espera ver chegar
  const aMarcar = filtrada.filter((v) => !pres[v.id]).sort((a, b) => (b.presenca_confirmada ? 1 : 0) - (a.presenca_confirmada ? 1 : 0));
  const chegaram = filtrada.filter((v) => pres[v.id]?.presente === true);
  const faltaram = filtrada.filter((v) => pres[v.id]?.presente === false);
  const total = (lista || []).length;
  const nChegaram = Object.values(pres).filter((p) => p.presente).length;
  const nFaltaram = Object.values(pres).filter((p) => !p.presente).length;

  async function marcar(v, presente) {
    setErro(''); setOcupado(v.id);
    try {
      await marcarPresenca(v.id, enc.id, presente, presente ? null : motivo);
      setPres((p) => ({ ...p, [v.id]: { vocacionado_id: v.id, presente, motivo: presente ? null : motivo || null } }));
      setFaltando(null); setMotivo('');
    } catch (e) { setErro(e.message); }
    finally { setOcupado(null); }
  }
  async function desfazer(v) {
    setErro(''); setOcupado(v.id);
    try {
      await desmarcarPresenca(v.id, enc.id);
      setPres((p) => { const n = { ...p }; delete n[v.id]; return n; });
    } catch (e) { setErro(e.message); }
    finally { setOcupado(null); }
  }

  if (enc === undefined || lista === null) return <p className="muted">Carregando…</p>;
  if (!enc) return (
    <div className="stack">
      <h1>Lista de presença</h1>
      <div className="card muted">Nenhum encontro aberto. <Link to="/encontros">Ver encontros</Link></div>
    </div>
  );

  const linha = (v, acoes) => (
    <div key={v.id} className="item pres-item" style={{ cursor: 'default' }}>
      <Avatar nome={v.nome} foto={v.foto_path} />
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <Link to={`/vocacionado/${v.id}`} style={{ color: 'inherit', fontWeight: 600 }}>{v.nome}</Link>
        <span className="small muted">{nomeAc(v.acompanhador_id)}{v.cidade ? ` · ${v.cidade}/${v.uf}` : ''}</span>
        {acoes.info}
      </span>
      <span className={'pres-acoes' + (acoes.so ? ' so' : '')}>{acoes.botoes}</span>
    </div>
  );

  return (
    <div className="stack">
      <div className="stack" style={{ gap: 4 }}>
        <h1>Lista de presença</h1>
        <p className="muted">{enc.numero}º {enc.titulo.replace(/^\d+º\s*/, '')} · {dt(enc.data_inicio)} a {dt(enc.data_fim)}</p>
      </div>
      <Link className="btn sm" style={{ alignSelf: 'flex-start' }} to={`/imprimir-encontro/${enc.id}`}>🖨 Imprimir as fichas de quem vem</Link>
      <div className="note info">Marque quem chegou. Ele já aparece pronto para o atendimento do acompanhador dele. Se a secretaria não marcar, o acompanhador também pode marcar.</div>
      <div className="row" style={{ gap: 6 }}>
        <span className="pill ok">{nChegaram} chegaram</span>
        <span className="pill warn">{nFaltaram} faltaram</span>
        <span className="pill gray">{Math.max(total - nChegaram - nFaltaram, 0)} a marcar</span>
      </div>
      <input className="i" placeholder="Buscar pelo nome" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar pelo nome" />
      {erro && <div className="note warn" role="alert">{erro}</div>}

      <h3>A marcar</h3>
      {aMarcar.length === 0 && <div className="card muted">{busca ? 'Ninguém com esse nome aqui.' : 'Todos marcados.'}</div>}
      {aMarcar.map((v) => linha(v, {
        info: <>
          {v.presenca_confirmada && <span className="pill ok" style={{ alignSelf: 'flex-start' }}>Confirmou na Ficha 2</span>}
          {faltando === v.id && (
            <span className="stack" style={{ gap: 6, marginTop: 6 }}>
              <span className="small" style={{ color: 'var(--fire)', fontWeight: 500 }}>Motivo da falta (se souber)</span>
              <span className="chips">{MOTIVOS_AUSENCIA.map((m) => <button key={m} className={motivo === m ? 'on' : ''} onClick={() => setMotivo(m)}>{m}</button>)}</span>
              <span className="row" style={{ gap: 8 }}>
                <button className="btn sm danger" disabled={ocupado === v.id} onClick={() => marcar(v, false)}>Salvar falta</button>
                <button className="linkbtn" onClick={() => { setFaltando(null); setMotivo(''); }}>Cancelar</button>
              </span>
            </span>
          )}
        </>,
        botoes: faltando === v.id ? null : <>
          <button className="btn sm primary" disabled={ocupado === v.id} onClick={() => marcar(v, true)}>Chegou</button>
          <button className="btn sm" disabled={ocupado === v.id} onClick={() => { setFaltando(v.id); setMotivo(''); }}>Faltou</button>
        </>,
      }))}

      {chegaram.length > 0 && <h3>Chegaram</h3>}
      {chegaram.map((v) => linha(v, {
        info: <span className="pill ok" style={{ alignSelf: 'flex-start' }}>✓ Chegou</span>,
        so: true, botoes: <button className="linkbtn" disabled={ocupado === v.id} onClick={() => desfazer(v)}>Desfazer</button>,
      }))}

      {faltaram.length > 0 && <h3>Faltaram</h3>}
      {faltaram.map((v) => linha(v, {
        info: <span className="pill warn" style={{ alignSelf: 'flex-start' }}>Faltou{pres[v.id]?.motivo ? ` · ${pres[v.id].motivo}` : ''}</span>,
        so: true, botoes: <button className="linkbtn" disabled={ocupado === v.id} onClick={() => desfazer(v)}>Desfazer</button>,
      }))}
    </div>
  );
}
