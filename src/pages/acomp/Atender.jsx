// "Iniciar atendimentos" no dia do encontro.
// Quem já chegou (marcado pela secretaria ou pelo próprio acompanhador) abre direto no atendimento.
// Quem ainda não chegou fica numa lista separada, com o botão "Chegou" para o acompanhador marcar.
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase, idade } from '../../lib/supabase.js';
import { useAuth } from '../../lib/auth.jsx';
import { carregarPresencas, marcarPresenca } from '../../lib/presenca.js';
import Avatar from '../../components/Avatar.jsx';

export default function Atender({ encontroId }) {
  const { gestor, perfil } = useAuth();
  const nav = useNavigate();
  const [lista, setLista] = useState(null);
  const [equipe, setEquipe] = useState([]);
  const [pres, setPres] = useState({});
  const [feitos, setFeitos] = useState({}); // atendimentos já registrados neste encontro
  const [filtroAc, setFiltroAc] = useState(gestor ? '' : perfil.id);
  const [busca, setBusca] = useState('');
  const [ocupado, setOcupado] = useState(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    let q = supabase.from('vocacionados').select('id,nome,nascimento,cidade,uf,foto_path,status,acompanhador_id,presenca_confirmada')
      .in('status', ['ativo', 'espera']).order('nome');
    if (!gestor) q = q.eq('acompanhador_id', perfil.id);
    q.then(({ data }) => {
      setLista(data || []);
      // gestor que também acompanha jovens começa vendo os seus
      if (gestor && (data || []).some((v) => v.acompanhador_id === perfil.id)) setFiltroAc(perfil.id);
    });
    if (gestor) supabase.from('profiles').select('id,nome,papel').eq('ativo', true).order('nome').then(({ data }) => setEquipe(data || []));
    carregarPresencas(encontroId).then(setPres);
    supabase.from('atendimentos').select('vocacionado_id').eq('encontro_id', encontroId).eq('finalizado', true).then(({ data }) => {
      const m = {}; (data || []).forEach((a) => { m[a.vocacionado_id] = true; }); setFeitos(m);
    });
  }, [gestor, perfil.id, encontroId]);

  const nomeAc = (id) => equipe.find((e) => e.id === id)?.nome || 'Sem acompanhador';
  const filtrada = useMemo(() => (lista || []).filter((v) =>
    (!filtroAc || (filtroAc === 'nenhum' ? !v.acompanhador_id : v.acompanhador_id === filtroAc)) &&
    (!busca || v.nome.toLowerCase().includes(busca.toLowerCase()))
  ), [lista, filtroAc, busca]);

  const chegaram = filtrada.filter((v) => pres[v.id]?.presente === true)
    .sort((a, b) => (feitos[a.id] ? 1 : 0) - (feitos[b.id] ? 1 : 0)); // quem falta atender vem primeiro
  const naoChegou = filtrada.filter((v) => !pres[v.id]);
  const faltaram = filtrada.filter((v) => pres[v.id]?.presente === false);

  async function chegou(v) {
    setErro(''); setOcupado(v.id);
    try {
      await marcarPresenca(v.id, encontroId, true);
      setPres((p) => ({ ...p, [v.id]: { vocacionado_id: v.id, presente: true, motivo: null } }));
    } catch (e) { setErro(e.message); }
    finally { setOcupado(null); }
  }

  const sub = (v) => [idade(v.nascimento) != null ? `${idade(v.nascimento)} anos` : null, v.cidade ? `${v.cidade}${v.uf ? '/' + v.uf : ''}` : null, gestor && filtroAc !== perfil.id ? nomeAc(v.acompanhador_id) : null].filter(Boolean).join(' · ');

  return (
    <div className="stack">
      <h1>Iniciar atendimentos</h1>

      {gestor && (
        <select className="i" value={filtroAc} onChange={(e) => setFiltroAc(e.target.value)} aria-label="Filtrar por acompanhador">
          <option value="">Todos os acompanhadores</option>
          <option value="nenhum">Sem acompanhador</option>
          {equipe.filter((e) => e.papel !== 'admin').map((e) => <option key={e.id} value={e.id}>{e.id === perfil.id ? `${e.nome} (os meus)` : e.nome}</option>)}
        </select>
      )}
      {(lista?.length || 0) > 8 && <input className="i" placeholder="Buscar pelo nome" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar pelo nome" />}
      {erro && <div className="note warn" role="alert">{erro}</div>}
      {lista === null && <p className="muted">Carregando…</p>}

      {lista && (
        <>
          <div className="secao-t"><h3>Chegaram · prontos para atender</h3><span className="small muted">{chegaram.length}</span></div>
          {chegaram.length === 0 && <div className="card muted small">Ninguém marcado como presente ainda. Quando a secretaria marcar a chegada, o jovem aparece aqui. Se ele já chegou e ainda não foi marcado, use “Chegou” logo abaixo.</div>}
          {chegaram.map((v) => (
            <button key={v.id} className="item" onClick={() => nav(feitos[v.id] ? `/vocacionado/${v.id}` : `/atendimento/${v.id}?encontro=${encontroId}`)}
              style={feitos[v.id] ? undefined : { borderColor: 'var(--gold)' }}>
              <Avatar nome={v.nome} foto={v.foto_path} />
              <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <b>{v.nome}</b>
                <span className="small muted">{sub(v)}</span>
                <span className="row" style={{ gap: 6 }}>
                  {feitos[v.id] ? <span className="pill ok">✓ Ficha registrada</span> : <span className="pill info">Abrir atendimento</span>}
                </span>
              </span>
              <span aria-hidden="true" className="muted">›</span>
            </button>
          ))}

          <div className="secao-t"><h3>Ainda não chegou</h3><span className="small muted">{naoChegou.length}</span></div>
          {naoChegou.length > 0 && <p className="small muted" style={{ marginTop: -6 }}>Se ele já está no encontro e a secretaria ainda não marcou, toque em “Chegou” para liberar o atendimento.</p>}
          {naoChegou.length === 0 && <div className="card muted small">Ninguém pendente.</div>}
          {naoChegou.map((v) => (
            <div key={v.id} className="item pres-item" style={{ cursor: 'default' }}>
              <Avatar nome={v.nome} foto={v.foto_path} />
              <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <Link to={`/vocacionado/${v.id}`} style={{ color: 'inherit', fontWeight: 600 }}>{v.nome}</Link>
                <span className="small muted">{sub(v)}</span>
                {v.presenca_confirmada && <span className="pill ok" style={{ alignSelf: 'flex-start' }}>Confirmou na Ficha 2</span>}
              </span>
              <span className="pres-acoes"><button className="btn sm primary" disabled={ocupado === v.id} onClick={() => chegou(v)}>Chegou</button></span>
            </div>
          ))}

          {faltaram.length > 0 && (
            <details className="card">
              <summary className="small" style={{ cursor: 'pointer' }}><b>Faltaram ({faltaram.length})</b></summary>
              <div className="stack" style={{ gap: 8, marginTop: 10 }}>
                {faltaram.map((v) => (
                  <div key={v.id} className="row" style={{ justifyContent: 'space-between', gap: 8 }}>
                    <span><Link to={`/vocacionado/${v.id}`} style={{ color: 'inherit' }}>{v.nome}</Link>{pres[v.id]?.motivo ? <span className="small muted"> · {pres[v.id].motivo}</span> : null}</span>
                    <button className="linkbtn" disabled={ocupado === v.id} onClick={() => chegou(v)}>Chegou, sim</button>
                  </div>
                ))}
              </div>
            </details>
          )}
        </>
      )}
    </div>
  );
}
