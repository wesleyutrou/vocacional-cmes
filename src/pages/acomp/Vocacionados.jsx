import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase, idade } from '../../lib/supabase.js';
import { useAuth } from '../../lib/auth.jsx';
import Avatar from '../../components/Avatar.jsx';
import Atender from './Atender.jsx';

export default function Vocacionados() {
  const [qs] = useSearchParams();
  const atender = qs.get('atender');
  return atender ? <Atender key={atender} encontroId={atender} /> : <Lista />;
}

function Lista() {
  const { gestor, perfil } = useAuth();
  const nav = useNavigate();
  const [lista, setLista] = useState(null);
  const [equipe, setEquipe] = useState([]);
  const [alertas, setAlertas] = useState({});
  const [filtroAc, setFiltroAc] = useState('');
  const [filtroSt, setFiltroSt] = useState('ativo');
  const [busca, setBusca] = useState('');

  useEffect(() => {
    let q = supabase.from('vocacionados').select('id,nome,nascimento,cidade,uf,foto_path,status,acompanhador_id,pre_ficha_em,presenca_confirmada,pre_ficha').order('nome');
    if (!gestor) q = q.eq('acompanhador_id', perfil.id);
    q.then(({ data }) => setLista(data || []));
    supabase.from('profiles').select('id,nome,papel').eq('ativo', true).order('nome').then(({ data }) => setEquipe(data || []));
    supabase.from('alertas').select('vocacionado_id').eq('resolvido', false).then(({ data }) => {
      const m = {}; (data || []).forEach((a) => { m[a.vocacionado_id] = (m[a.vocacionado_id] || 0) + 1; }); setAlertas(m);
    });
  }, [gestor, perfil.id]);

  const nomeAc = (id) => equipe.find((e) => e.id === id)?.nome || 'Sem acompanhador';
  const filtrada = useMemo(() => (lista || []).filter((v) =>
    (!filtroSt || v.status === filtroSt) &&
    (!filtroAc || (filtroAc === 'nenhum' ? !v.acompanhador_id : v.acompanhador_id === filtroAc)) &&
    (!busca || v.nome.toLowerCase().includes(busca.toLowerCase()))
  ), [lista, filtroAc, filtroSt, busca]);

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1>{gestor ? 'Vocacionados' : 'Meus vocacionados'}</h1>
        {gestor && <Link className="btn sm" to="/cadastrar">+ Cadastrar</Link>}
      </div>

      {gestor && (
        <div className="grid2">
          <select className="i" value={filtroAc} onChange={(e) => setFiltroAc(e.target.value)} aria-label="Filtrar por acompanhador">
            <option value="">Todos os acompanhadores</option>
            <option value="nenhum">Sem acompanhador</option>
            {equipe.filter((e) => e.papel !== 'admin').map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
          </select>
          <select className="i" value={filtroSt} onChange={(e) => setFiltroSt(e.target.value)} aria-label="Filtrar por situação">
            <option value="ativo">Ativos</option><option value="espera">Em espera</option><option value="saiu">Saíram</option><option value="ingressou">Ingressaram</option><option value="">Todos</option>
          </select>
        </div>
      )}
      {(lista?.length || 0) > 8 && <input className="i" placeholder="Buscar pelo nome" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar pelo nome" />}

      {lista === null && <p className="muted">Carregando…</p>}
      {lista && filtrada.length === 0 && <div className="card muted">Nenhum vocacionado aqui ainda.</div>}

      {filtrada.map((v) => (
        <button key={v.id} className="item" onClick={() => nav(`/vocacionado/${v.id}`)}>
          <Avatar nome={v.nome} foto={v.foto_path} />
          <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
            <b>{v.nome}</b>
            <span className="small muted">{idade(v.nascimento) ?? '?'} anos · {v.cidade}/{v.uf}{gestor ? ` · ${nomeAc(v.acompanhador_id)}` : ''}</span>
            <span className="row" style={{ gap: 6 }}>
              {v.status === 'espera' && <span className="pill info">Em espera</span>}
              {v.status === 'saiu' && <span className="pill gray">Saiu</span>}
              {v.status === 'ingressou' && <span className="pill ok">Ingressou</span>}
              {alertas[v.id] > 0 && <span className="pill warn">{alertas[v.id]} assunto(s) a tratar</span>}
              {!v.pre_ficha_em && v.status === 'ativo' && <span className="pill gray">Pré-ficha pendente</span>}
              {gestor && v.presenca_confirmada && !v.pre_ficha?.pagamento_confirmado && <span className="pill info">Pagamento a confirmar</span>}
              {v.presenca_confirmada && v.pre_ficha?.fora_periodo && <span className="pill warn">Chega ou sai fora do período</span>}
            </span>
          </span>
          <span aria-hidden="true" className="muted">›</span>
        </button>
      ))}
    </div>
  );
}
