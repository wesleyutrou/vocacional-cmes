// Visão da coordenação: cada acompanhador, os jovens sob sua responsabilidade e o que está pendente.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { dt } from '../../lib/config.js';
import { idade } from '../../lib/supabase.js';
import { carregarPainel, quando, META_TRILHAS, SEM_CONTATO_DIAS } from '../../lib/painel.js';
import Avatar from '../../components/Avatar.jsx';
import Voltar from '../../components/Voltar.jsx';

export default function Acompanhadores() {
  const { id } = useParams();
  const [d, setD] = useState(null);
  useEffect(() => { carregarPainel().then(setD); }, []);
  if (!d) return <p className="muted">Carregando…</p>;
  return id ? <Detalhe d={d} id={id} /> : <Lista d={d} />;
}

function Lista({ d }) {
  const total = d.jovens.length;
  const comPend = d.jovens.filter((j) => j.pendencias.length).length;
  return (
    <div className="stack">
      <div>
        <h1>Acompanhadores</h1>
        <p className="muted small">Quem acompanha quem e o que está pendente. Contato = trilha enviada ou atendimento (no encontro, online, WhatsApp ou extra). Pendência: {SEM_CONTATO_DIAS} dias sem contato, ou menos de {META_TRILHAS} trilhas entre um encontro e outro.</p>
      </div>
      <Link className="btn sm" style={{ alignSelf: 'flex-start' }} to="/reuniao">🖨 Imprimir o resumo para a reunião geral</Link>
      <div className="stats">
        <div className="stat"><b>{total}</b><span className="small muted">vocacionados ativos ou em espera</span></div>
        <div className="stat"><b>{d.acompanhadores.length}</b><span className="small muted">acompanhadores</span></div>
        <div className="stat"><b>{comPend}</b><span className="small muted">jovens com pendência</span></div>
      </div>
      {d.semAcompanhador.length > 0 && (
        <Link to="/vocacionados" className="note warn" style={{ textDecoration: 'none' }}>
          <b>{d.semAcompanhador.length} {d.semAcompanhador.length === 1 ? 'jovem está' : 'jovens estão'} sem acompanhador:</b> {d.semAcompanhador.map((j) => j.nome).join(', ')}.
        </Link>
      )}
      {d.acompanhadores.length === 0 && <div className="card muted">Nenhum acompanhador cadastrado ainda.</div>}
      {d.acompanhadores.map((a) => (
        <Link key={a.id} to={`/acompanhadores/${a.id}`} className="item ac-card">
          <Avatar nome={a.nome} />
          <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
            <b>{a.nome}</b>
            <span className="small muted">{a.jovens.length} {a.jovens.length === 1 ? 'jovem' : 'jovens'} · último atendimento {quando(a.ultimoAtendimento)} · última trilha enviada {quando(a.ultimaTrilha)} · {a.trilhasNoCiclo} {a.trilhasNoCiclo === 1 ? 'trilha enviada' : 'trilhas enviadas'} desde o último encontro</span>
            <span className="row" style={{ gap: 6 }}>
              {a.comPendencia > 0
                ? <span className="pill warn">⚠ {a.comPendencia} {a.comPendencia === 1 ? 'jovem com pendência' : 'jovens com pendência'}</span>
                : <span className="pill ok">✓ Em dia</span>}
            </span>
          </span>
          <span aria-hidden="true" className="muted">›</span>
        </Link>
      ))}
    </div>
  );
}

function Detalhe({ d, id }) {
  const nav = useNavigate();
  const a = d.acompanhadores.find((x) => x.id === id);
  if (!a) return <div className="stack"><Voltar para="/acompanhadores" /><div className="card">Acompanhador não encontrado.</div></div>;
  const js = [...a.jovens].sort((x, y) => y.pendencias.length - x.pendencias.length || x.nome.localeCompare(y.nome));
  const presentes = a.jovens.reduce((s, j) => s + j.presentes, 0);
  const possiveis = a.jovens.reduce((s, j) => s + j.encontros.length, 0);
  return (
    <div className="stack">
      <Voltar para="/acompanhadores" rotulo="Acompanhadores" />
      <div className="row" style={{ gap: 12 }}>
        <Avatar nome={a.nome} lg />
        <div><h1 style={{ margin: 0 }}>{a.nome}</h1><span className="small muted">{a.jovens.length} {a.jovens.length === 1 ? 'jovem acompanhado' : 'jovens acompanhados'}</span></div>
      </div>
      <div className="stats">
        <div className="stat"><b>{quando(a.ultimoAtendimento)}</b><span className="small muted">último atendimento registrado</span></div>
        <div className="stat"><b>{quando(a.ultimaTrilha)}</b><span className="small muted">última trilha enviada</span></div>
        <div className="stat"><b>{a.jovens.filter((j) => j.trilha.noCiclo >= META_TRILHAS).length}/{a.jovens.length}</b><span className="small muted">jovens com as {META_TRILHAS} trilhas desde o último encontro{d.ultimoEnc ? ` (${dt(d.ultimoEnc.data_inicio)})` : ''}</span></div>
        <div className="stat"><b>{possiveis ? `${Math.round((presentes / possiveis) * 100)}%` : '—'}</b><span className="small muted">presença nos encontros ({presentes} de {possiveis})</span></div>
        <div className="stat"><b>{a.comPendencia}</b><span className="small muted">jovens com pendência</span></div>
      </div>

      {a.jovens.length > 0 && <DiasSemContato jovens={a.jovens} />}

      <h3>Jovens</h3>
      {js.length === 0 && <div className="card muted">Nenhum jovem com este acompanhador.</div>}
      {js.map((j) => (
        <button key={j.id} className="item" onClick={() => nav(`/vocacionado/${j.id}`)}>
          <Avatar nome={j.nome} foto={j.foto_path} />
          <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
            <b>{j.nome}</b>
            <span className="small muted">{[idade(j.nascimento) != null && `${idade(j.nascimento)} anos`, j.cidade && `${j.cidade}/${j.uf}`, j.status === 'espera' && 'em espera'].filter(Boolean).join(' · ')}</span>
            <span className="small">Último contato {quando(j.ultimoContato)} · último atendimento {quando(j.ultimoAtendimento)} · trilhas desde o último encontro: {j.trilha.noCiclo} de {META_TRILHAS} · presença {j.presentes}/{j.encontros.length} · vídeos assistidos {j.trilha.assistidos}/{j.trilha.liberados}</span>
            {j.pendencias.length > 0
              ? <span className="row" style={{ gap: 6 }}>{j.pendencias.map((p) => <span key={p} className="pill warn">⚠ {p}</span>)}</span>
              : <span className="row"><span className="pill ok">✓ Em dia</span></span>}
          </span>
          <span aria-hidden="true" className="muted">›</span>
        </button>
      ))}
    </div>
  );
}

// Barras: dias desde o último contato (trilha ou atendimento) de cada jovem (uma cor só; "nunca" em cinza listrado, com o texto).
function DiasSemContato({ jovens }) {
  const linhas = [...jovens].sort((x, y) => (y.diasSemContato ?? 1e9) - (x.diasSemContato ?? 1e9));
  const max = Math.max(SEM_CONTATO_DIAS * 2, ...linhas.map((j) => j.diasSemContato || 0));
  const limite = (SEM_CONTATO_DIAS / max) * 100;
  return (
    <div className="card stack" style={{ gap: 10 }}>
      <div>
        <h3 style={{ margin: 0 }}>Dias desde o último contato</h3>
        <span className="small muted">Trilha enviada ou atendimento. A linha tracejada marca {SEM_CONTATO_DIAS} dias: passou dela, vira pendência.</span>
      </div>
      <div className="barras" role="table" aria-label="Dias desde o último contato, por jovem">
        {linhas.map((j) => {
          const nunca = j.diasSemContato === null;
          const rotulo = nunca ? 'sem contato' : `${j.diasSemContato} ${j.diasSemContato === 1 ? 'dia' : 'dias'}`;
          return (
            <div key={j.id} className="barras__linha" role="row" title={`${j.nome}: ${rotulo}`}>
              <span className="barras__nome" role="cell">{j.nome.split(' ').slice(0, 2).join(' ')}</span>
              <span className="barras__trilho" role="cell" aria-label={rotulo}>
                <i className={nunca ? 'nunca' : ''} style={{ width: `${nunca ? 100 : Math.max(1.5, ((j.diasSemContato || 0) / max) * 100)}%` }} />
                <em style={{ left: `${limite}%` }} aria-hidden="true" />
              </span>
              <span className="barras__valor" role="cell">{rotulo}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
