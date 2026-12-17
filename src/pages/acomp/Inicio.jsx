import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase.js';
import { useAuth } from '../../lib/auth.jsx';
import { encontroAtual, proximasDatas } from '../../lib/encontros.js';
import { dt, precisaPix, valorContribuicao } from '../../lib/config.js';
import BotaoPix from '../../components/BotaoPix.jsx';
import { diasDesde, data } from '../../lib/trilha.js';

export default function Inicio() {
  const { perfil, gestor, admin } = useAuth();
  const nav = useNavigate();
  const [enc, setEnc] = useState(undefined);
  const [datas, setDatas] = useState([]);
  const [alertas, setAlertas] = useState([]);
  const [obs, setObs] = useState([]);
  const [novas, setNovas] = useState(0);
  const [trilha, setTrilha] = useState({ respostas: [], parados: [] });
  const [semPix, setSemPix] = useState([]); // vão pagar depois e ainda não receberam a chave Pix
  const [pixVez, setPixVez] = useState(0);

  useEffect(() => {
    encontroAtual({ incluirFechado: true }).then(setEnc);
    proximasDatas().then(setDatas);
    if (admin) return;
    supabase.from('alertas').select('id, bloco, vocacionado_id, vocacionados(nome)').eq('resolvido', false).order('criado_em', { ascending: false }).limit(30)
      .then(({ data }) => setAlertas(data || []));
    supabase.from('observacoes').select('id, texto, vocacionado_id, vocacionados(nome)').eq('tratada', false).order('criado_em', { ascending: false }).limit(30)
      .then(({ data }) => setObs(data || []));
    // trilha: o que os jovens assistiram e escreveram, e o que está parado há tempo (cada um vê só os seus; a gestão, todos)
    Promise.all([
      supabase.from('trilha_liberacoes').select('id,vocacionado_id,video_id,liberado_em,assistido_em,resposta,respondido_em').order('liberado_em', { ascending: false }).limit(300),
      supabase.from('trilha_videos').select('id,titulo'),
      supabase.from('vocacionados').select('id,nome').in('status', ['ativo', 'espera']),
      supabase.from('trilha_config').select('lembrete_dias').eq('id', 1).maybeSingle(),
    ]).then(([l, t, v, c]) => {
      const dias = c.data?.lembrete_dias || 7;
      const titulo = Object.fromEntries((t.data || []).map((x) => [x.id, x.titulo]));
      const nome = Object.fromEntries((v.data || []).map((x) => [x.id, x.nome]));
      const ls = (l.data || []).filter((x) => nome[x.vocacionado_id]).map((x) => ({ ...x, titulo: titulo[x.video_id], nome: nome[x.vocacionado_id] }));
      setTrilha({
        respostas: ls.filter((x) => x.resposta && diasDesde(x.respondido_em) <= 30).sort((a, b) => b.respondido_em.localeCompare(a.respondido_em)).slice(0, 8),
        parados: ls.filter((x) => !x.assistido_em && diasDesde(x.liberado_em) >= dias),
      });
    });
    if (gestor) supabase.from('inscricoes').select('id', { count: 'exact', head: true }).eq('status', 'nova')
      .then(({ count }) => setNovas(count || 0));
  }, [admin, gestor]);

  useEffect(() => {
    if (admin) return;
    supabase.from('vocacionados').select('id,nome,whatsapp,presenca_confirmada,pre_ficha,comprovante_path').eq('presenca_confirmada', true).in('status', ['ativo', 'espera'])
      .then(({ data }) => setSemPix((data || []).filter(precisaPix)));
  }, [admin, pixVez]);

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
          {enc && <div className="muted">{dt(enc.data_inicio)} a {dt(enc.data_fim)} · Sítio em Parelheiros{enc.aberto === false ? ' · confirmações fechadas' : ''}</div>}
          {enc && <div className="row" style={{ gap: 8 }}>
            {gestor && <Link className="btn light" to="/presenca">Lista de presença</Link>}
            <button className="btn light" onClick={() => nav(`/vocacionados?atender=${enc.id}`)}>Iniciar atendimentos</button>
          </div>}
          {enc === null && gestor && <Link className="btn light" to="/encontros">Cadastrar as datas do ano</Link>}
        </div>
      )}

      {gestor && novas > 0 && (
        <Link to="/triagem" className="note warn" style={{ textDecoration: 'none' }}><b>{novas} {novas === 1 ? 'ficha nova' : 'fichas novas'}</b> aguardando triagem.</Link>
      )}

      {!admin && (Object.keys(porVoc).length > 0 || obs.length > 0 || semPix.length > 0) && (
        <section className="stack">
          <h3>Pendências{gestor ? ' da equipe' : ''}</h3>
          {semPix.map((v) => (
            <div key={v.id} className="note warn stack" style={{ gap: 8 }}>
              <span><b>Pagamento pendente · {v.nome}</b><br />Escolheu “Vou pagar depois” na Ficha 2 e ainda não pagou. Envie a chave Pix para ele.</span>
              <span className="row" style={{ gap: 10 }}>
                <BotaoPix v={v} valor={valorContribuicao(enc)} quem={perfil?.nome} aoEnviar={() => setPixVez((n) => n + 1)} />
                <Link to={`/vocacionado/${v.id}`} className="small">Ver ficha</Link>
              </span>
            </div>
          ))}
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

      {!admin && (trilha.respostas.length > 0 || trilha.parados.length > 0) && (
        <section className="stack">
          <h3>Trilha · para ler antes do encontro</h3>
          {trilha.respostas.map((r) => (
            <Link key={r.id} to={`/vocacionado/${r.vocacionado_id}?aba=trilha`} className="note ok" style={{ textDecoration: 'none' }}>
              <b>{r.nome}</b> · {r.titulo} · {data(r.respondido_em)}<br /><i>“{r.resposta}”</i>
            </Link>
          ))}
          {trilha.parados.map((r) => (
            <Link key={r.id} to={`/vocacionado/${r.vocacionado_id}?aba=trilha`} className="note info" style={{ textDecoration: 'none' }}>
              <b>{r.nome}</b> ainda não assistiu {r.titulo} (liberado há {diasDesde(r.liberado_em)} dias). Você decide se lembra ou espera.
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
