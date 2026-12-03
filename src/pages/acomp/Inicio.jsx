import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase.js';
import { useAuth } from '../../lib/auth.jsx';
import { encontroAtual, proximasDatas } from '../../lib/encontros.js';
import { dt } from '../../lib/config.js';

export default function Inicio() {
  const { perfil, gestor, admin } = useAuth();
  const nav = useNavigate();
  const [enc, setEnc] = useState(undefined);
  const [datas, setDatas] = useState([]);
  const [alertas, setAlertas] = useState([]);
  const [obs, setObs] = useState([]);
  const [novas, setNovas] = useState(0);

  useEffect(() => {
    encontroAtual().then(setEnc);
    proximasDatas().then(setDatas);
    if (admin) return;
    supabase.from('alertas').select('id, bloco, vocacionado_id, vocacionados(nome)').eq('resolvido', false).order('criado_em', { ascending: false }).limit(30)
      .then(({ data }) => setAlertas(data || []));
    supabase.from('observacoes').select('id, texto, vocacionado_id, vocacionados(nome)').eq('tratada', false).order('criado_em', { ascending: false }).limit(30)
      .then(({ data }) => setObs(data || []));
    if (gestor) supabase.from('inscricoes').select('id', { count: 'exact', head: true }).eq('status', 'nova')
      .then(({ count }) => setNovas(count || 0));
  }, [admin, gestor]);

  // agrupa alertas por vocacionado
  const porVoc = {};
  alertas.forEach((a) => { (porVoc[a.vocacionado_id] ||= { nome: a.vocacionados?.nome || '', blocos: [] }).blocos.push(a.bloco); });

  const primeiro = (perfil?.nome || '').trim();
  return (
    <div className="stack">
      <p className="muted">A Paz de Jesus{primeiro ? `, ${primeiro}` : ''}.</p>

      {admin ? (
        <div className="card stack">
          <h2>Administração</h2>
          <p className="muted">Você gerencia a equipe, o calendário e acompanha os números do processo. Por privacidade, o conteúdo das fichas dos jovens fica só com os acompanhadores, o Frei Douglas e o Frei Alex.</p>
          <div className="row"><Link className="btn" to="/equipe">Equipe</Link><Link className="btn" to="/encontros">Encontros</Link><Link className="btn" to="/numeros">Números</Link></div>
        </div>
      ) : (
        <div className="hero">
          <div className="small muted">{enc?.hoje ? 'Hoje' : 'Próximo encontro'}</div>
          <h2 style={{ color: '#fff', fontSize: 24 }}>{enc ? `${enc.numero}º ${enc.titulo.replace(/^\d+º\s*/, '')}` : enc === null ? 'Nenhum encontro cadastrado' : '…'}</h2>
          {enc && <div className="muted">{dt(enc.data_inicio)} a {dt(enc.data_fim)} · Sítio em Parelheiros</div>}
          {enc && <button className="btn light" onClick={() => nav(`/vocacionados?atender=${enc.id}`)}>Iniciar atendimentos</button>}
          {enc === null && gestor && <Link className="btn light" to="/encontros">Cadastrar as datas do ano</Link>}
        </div>
      )}

      {gestor && novas > 0 && (
        <Link to="/fichas" className="note warn" style={{ textDecoration: 'none' }}><b>{novas} {novas === 1 ? 'ficha nova' : 'fichas novas'}</b> aguardando triagem.</Link>
      )}

      {!admin && (Object.keys(porVoc).length > 0 || obs.length > 0) && (
        <section className="stack">
          <h3>Pendências{gestor ? ' da equipe' : ''}</h3>
          {obs.map((o) => (
            <Link key={o.id} to={`/vocacionado/${o.vocacionado_id}`} className="note warn" style={{ textDecoration: 'none' }}>
              <b>Observação do Frei Douglas · {o.vocacionados?.nome}</b><br />{o.texto}
            </Link>
          ))}
          {Object.entries(porVoc).map(([vid, v]) => (
            <Link key={vid} to={`/vocacionado/${vid}`} className="note warn" style={{ textDecoration: 'none' }}>
              <b>Assuntos não conversados · {v.nome}</b><br />{v.blocos.join(', ')}
            </Link>
          ))}
        </section>
      )}

      <section className="stack">
        <h3>Próximas datas</h3>
        <div className="card list">
          {datas.length === 0 && <div className="muted">Nenhuma data cadastrada.</div>}
          {datas.map((d) => (
            <div key={d.id} className="row" style={{ justifyContent: 'space-between' }}>
              <span>{d.titulo}</span><span className="muted small">{dt(d.data_inicio)}{d.data_fim !== d.data_inicio ? ` a ${dt(d.data_fim)}` : ''}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
