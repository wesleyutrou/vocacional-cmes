// Triagem e Fichas, duas telas do menu com o mesmo cartão:
// - Triagem: as inscrições novas, para aprovar ou não (com os avisos do que falta antes de mandar a mensagem);
// - Fichas: as já decididas, com o selo "mensagem não enviada / enviada" ao lado do nome e o botão do WhatsApp.
import { useEffect, useState } from 'react';
import { supabase, idade } from '../../lib/supabase.js';
import { useAuth } from '../../lib/auth.jsx';
import { encontroAtual } from '../../lib/encontros.js';
import { dt, linkWhatsApp, mensagemAcolhimento, mensagemAprovacao, pendenciasMensagem } from '../../lib/config.js';
import Avatar from '../../components/Avatar.jsx';
import { Link } from 'react-router-dom';

const ENSINO = { completo: 'Concluído', cursando: 'Cursando', incompleto: 'Não concluído' };
const dataBr = (iso) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '—');
const ABAS = {
  triagem: [['pre_aprovada', 'Pré-aprovadas'], ['outras', 'Em espera ou reprovadas pela triagem']],
  fichas: [['aprovada', 'Aprovadas'], ['reprovada', 'Não aprovadas'], ['todas', 'Todas']],
};

// enquanto o banco não tem a coluna mensagem_enviada_em (supabase/ajustes-triagem.sql), o selo fica neste aparelho
const LOCAL = 'cmes-mensagens-enviadas';
const lerLocal = () => { try { return JSON.parse(localStorage.getItem(LOCAL) || '{}'); } catch { return {}; } };

// Tudo o que o jovem respondeu na Ficha 1, na ordem das perguntas, para a equipe ler antes de decidir
function FichaCompleta({ i }) {
  const linhas = [
    ['Ciente de que o vocacional é em São Paulo, capital', i.ciente_sao_paulo ? 'Sim' : 'Não'],
    ['Nome completo', i.nome],
    ['Nascimento', `${dataBr(i.nascimento)} (${idade(i.nascimento)} anos)`],
    ['Cidade', `${i.cidade}/${i.uf}`],
    ['E-mail', i.email || 'Não tem e-mail'],
    ['Foto', i.foto_path ? 'Enviou, com autorização de uso' : 'Não enviou'],
    ['Redes sociais', i.redes_sociais || '—'],
    ['Já esteve em seminário, instituto, nova comunidade ou ordem', i.vocacao_regressa ? `Sim · ${i.regressa_detalhe || 'sem detalhe'}` : 'Não'],
    ['Ensino médio', (ENSINO[i.ensino_medio] || i.ensino_medio) + (i.ensino_medio_detalhe ? ` · ${i.ensino_medio_detalhe}` : '')],
    ['WhatsApp', i.whatsapp],
    ['Como conheceu', i.como_conheceu || '—'],
    ['Consentimento (LGPD)', i.consentimento ? 'Sim' : 'Não'],
    ['Enviada em', dt(i.criado_em.slice(0, 10))],
  ];
  return (
    <details className="ficha-completa">
      <summary>Ver ficha completa</summary>
      <div className="ficha-completa__corpo">
        {i.foto_path && <Avatar nome={i.nome} foto={i.foto_path} lg />}
        <dl>{linhas.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      </div>
    </details>
  );
}

export default function Fichas({ modo = 'fichas' }) {
  const { perfil } = useAuth();
  const abas = ABAS[modo];
  const [aba, setAba] = useState(abas[0][0]);
  const [lista, setLista] = useState(null);
  const [tokens, setTokens] = useState({});
  const [equipe, setEquipe] = useState([]);
  const [enc, setEnc] = useState(undefined);
  const [acomp, setAcomp] = useState({});
  const [motivo, setMotivo] = useState({});
  const [busca, setBusca] = useState('');
  const [enviadas, setEnviadas] = useState(lerLocal);
  const [semColuna, setSemColuna] = useState(false);
  const [recem, setRecem] = useState([]); // decididas agora há pouco, nesta tela: falta mandar a mensagem
  const [erro, setErro] = useState('');

  async function carregar() {
    let q = supabase.from('inscricoes').select('*').order(modo === 'fichas' ? 'decidido_em' : 'criado_em', { ascending: false }).limit(300);
    if (aba === 'pre_aprovada') q = q.eq('status', 'nova').eq('triagem', 'pre_aprovada');
    else if (aba === 'outras') q = q.eq('status', 'nova').neq('triagem', 'pre_aprovada');
    else if (aba === 'todas') q = q.neq('status', 'nova');
    else q = q.eq('status', aba);
    const { data } = await q;
    setLista(data || []);
    const ids = (data || []).map((i) => i.vocacionado_id).filter(Boolean);
    if (ids.length) {
      const { data: vs } = await supabase.from('vocacionados').select('id,token').in('id', ids);
      setTokens(Object.fromEntries((vs || []).map((v) => [v.id, v.token])));
    }
  }
  useEffect(() => { setLista(null); carregar(); }, [aba]); // eslint-disable-line
  useEffect(() => {
    supabase.from('profiles').select('id,nome,papel').eq('ativo', true).neq('papel', 'admin').order('nome').then(({ data }) => setEquipe(data || []));
    encontroAtual().then(setEnc);
  }, []);

  const linkFicha = (token) => `${window.location.origin}${window.location.pathname}#/pre-ficha/${token}`;
  function mensagem(i) {
    if (i.status === 'aprovada' && tokens[i.vocacionado_id]) return linkWhatsApp(i.whatsapp, mensagemAprovacao({ nome: i.nome, encontro: enc, link: linkFicha(tokens[i.vocacionado_id]) }));
    if (i.status === 'reprovada') return linkWhatsApp(i.whatsapp, mensagemAcolhimento({ nome: i.nome, motivo: i.motivo_reprovacao || '' }));
    return null;
  }
  const enviadaEm = (i) => i.mensagem_enviada_em || enviadas[i.id] || null;

  // a equipe tocou em "Enviar no WhatsApp": a mensagem fica marcada como enviada (selo ao lado do nome)
  async function marcarEnviada(i) {
    const agora = new Date().toISOString();
    setLista((l) => (l || []).map((x) => (x.id === i.id ? { ...x, mensagem_enviada_em: agora } : x)));
    setRecem((r) => r.map((x) => (x.id === i.id ? { ...x, mensagem_enviada_em: agora } : x)));
    const { error } = await supabase.from('inscricoes').update({ mensagem_enviada_em: agora }).eq('id', i.id);
    if (error) {
      const novo = { ...lerLocal(), [i.id]: agora };
      try { localStorage.setItem(LOCAL, JSON.stringify(novo)); } catch { /* sem armazenamento */ }
      setEnviadas(novo); setSemColuna(true);
    }
  }

  async function aprovar(i) {
    setErro('');
    const { data: vid, error } = await supabase.rpc('aprovar_inscricao', { p_inscricao: i.id, p_acompanhador: acomp[i.id] || null });
    if (error) return setErro('Não foi possível aprovar. Tente de novo.');
    const { data: v } = await supabase.from('vocacionados').select('token').eq('id', vid).single();
    setTokens((t) => ({ ...t, [vid]: v.token }));
    setRecem((r) => [...r, { ...i, status: 'aprovada', vocacionado_id: vid }]);
    carregar();
  }
  async function reprovar(i) {
    setErro('');
    const m = motivo[i.id] ?? i.motivo_triagem ?? '';
    const { error } = await supabase.from('inscricoes').update({ status: 'reprovada', motivo_reprovacao: m || null, decidido_por: perfil.id, decidido_em: new Date().toISOString() }).eq('id', i.id);
    if (error) return setErro('Não foi possível registrar. Tente de novo.');
    setRecem((r) => [...r, { ...i, status: 'reprovada', motivo_reprovacao: m || null }]);
    carregar();
  }

  const pendencias = enc === undefined ? [] : pendenciasMensagem(enc);
  const t = busca.trim().toLowerCase();
  const visiveis = (lista || []).filter((i) => !t || i.nome.toLowerCase().includes(t) || (i.cidade || '').toLowerCase().includes(t));
  const faltam = recem.filter((i) => !enviadaEm(i));

  const Selo = ({ i }) => (enviadaEm(i)
    ? <span className="selo selo--ok" title="A equipe abriu o WhatsApp com a mensagem pronta">✓ Mensagem enviada · {dt(enviadaEm(i).slice(0, 10))}</span>
    : <span className="selo selo--falta">Mensagem não enviada</span>);
  const BotaoWhats = ({ i, primario }) => {
    const href = mensagem(i);
    if (!href) return null;
    return (
      <a className={'btn sm' + (primario ? ' primary' : '')} href={href} target="_blank" rel="noreferrer" onClick={() => marcarEnviada(i)}>
        {enviadaEm(i) ? 'Enviar de novo no WhatsApp' : 'Enviar mensagem no WhatsApp'}
      </a>
    );
  };

  return (
    <div className="stack">
      <div>
        <h1>{modo === 'triagem' ? 'Triagem' : 'Fichas'}</h1>
        <p className="muted small">{modo === 'triagem'
          ? 'As inscrições que chegaram pelo site, para aprovar ou não. Depois de decidir, a ficha passa para Fichas.'
          : 'As inscrições já decididas. Ao lado do nome, o selo mostra se a mensagem do WhatsApp já foi enviada.'}</p>
      </div>
      {modo === 'fichas' && <ImprimirAtalho />}
      <div className="tabs" role="tablist">{abas.map(([k, r]) => <button key={k} role="tab" aria-selected={aba === k} className={aba === k ? 'on' : ''} onClick={() => setAba(k)}>{r}</button>)}</div>

      {pendencias.length > 0 && (
        <div className="note warn stack" style={{ gap: 6 }}>
          <b>Antes de enviar as mensagens:</b>
          {pendencias.map((p) => <span key={p}>• {p}</span>)}
        </div>
      )}
      {erro && <div className="note warn">{erro}</div>}
      {semColuna && <div className="note info small">O selo de mensagem enviada ficou guardado só neste aparelho. Para valer para toda a equipe, rode uma vez o arquivo supabase/ajustes-triagem.sql no Supabase.</div>}

      {faltam.length > 0 && (
        <div className="note ok stack" style={{ gap: 8 }}>
          <b>Falta enviar a mensagem no WhatsApp:</b>
          {faltam.map((i) => (
            <div key={i.id} className="row" style={{ gap: 10, justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <span>{i.nome} · {i.status === 'aprovada' ? 'aprovado' : 'não aprovado'}</span>
              <BotaoWhats i={i} primario />
            </div>
          ))}
        </div>
      )}

      {modo === 'fichas' && <input className="i" type="search" placeholder="Buscar por nome ou cidade" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar ficha" />}

      {lista === null && <p className="muted">Carregando…</p>}
      {lista && visiveis.length === 0 && <div className="card muted">{modo === 'triagem' ? 'Nenhuma inscrição esperando aqui.' : 'Nenhuma ficha aqui.'}</div>}

      {visiveis.map((i) => (
        <article key={i.id} className="card stack">
          <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
            <Avatar nome={i.nome} foto={i.foto_path} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="ficha-nome"><b>{i.nome}</b>{i.status !== 'nova' && <Selo i={i} />}</div>
              <div className="small muted">{idade(i.nascimento)} anos · {i.cidade}/{i.uf} · enviada em {dt(i.criado_em.slice(0, 10))}</div>
            </div>
            {i.status === 'nova' && i.triagem === 'pre_aprovada' && <span className="pill ok">Pré-aprovada</span>}
            {i.status === 'nova' && i.triagem === 'pre_reprovada' && <span className="pill warn">{i.motivo_triagem}</span>}
            {i.status === 'nova' && i.triagem === 'em_espera' && <span className="pill info">{i.motivo_triagem}</span>}
          </div>
          <div className="small">
            WhatsApp {i.whatsapp}{i.email ? ` · ${i.email}` : ''}<br />
            Ensino médio: {ENSINO[i.ensino_medio] || i.ensino_medio}{i.ensino_medio_detalhe ? ` (${i.ensino_medio_detalhe})` : ''} · Conheceu por: {i.como_conheceu || '—'}
            {i.vocacao_regressa && <><br /><span style={{ color: 'var(--fire)' }}>Vocação regressa: {i.regressa_detalhe || 'sem detalhe'}</span></>}
          </div>
          <FichaCompleta i={i} />

          {i.status === 'nova' ? (
            <div className="stack" style={{ gap: 8 }}>
              {i.triagem !== 'pre_reprovada' && (
                <div className="grid2">
                  <select className="i" value={acomp[i.id] || ''} onChange={(e) => setAcomp({ ...acomp, [i.id]: e.target.value })} aria-label="Acompanhador">
                    <option value="">Acompanhador (pode definir depois)</option>
                    {equipe.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
                  </select>
                  <button className="btn primary" onClick={() => aprovar(i)}>{i.triagem === 'em_espera' ? 'Aceitar como vocacionado em espera' : 'Aprovar'}</button>
                </div>
              )}
              <div className="grid2">
                <input className="i" placeholder="Motivo (vai na mensagem de acolhimento)" value={motivo[i.id] ?? i.motivo_triagem ?? ''} onChange={(e) => setMotivo({ ...motivo, [i.id]: e.target.value })} aria-label="Motivo" />
                <button className="btn danger" onClick={() => reprovar(i)}>Não aprovar, com acolhimento</button>
              </div>
            </div>
          ) : (
            <div className="row" style={{ gap: 10, flexWrap: 'wrap', justifyContent: 'space-between' }}>
              <span className={'pill ' + (i.status === 'aprovada' ? 'ok' : 'gray')}>{i.status === 'aprovada' ? 'Aprovada' : `Não aprovada${i.motivo_reprovacao ? ' · ' + i.motivo_reprovacao : ''}`} em {dt(i.decidido_em?.slice(0, 10))}</span>
              <BotaoWhats i={i} primario={!enviadaEm(i)} />
            </div>
          )}
        </article>
      ))}
    </div>
  );
}

// Atalho para imprimir as folhas de todos que confirmaram presença num encontro
function ImprimirAtalho() {
  const [encs, setEncs] = useState([]);
  const [sel, setSel] = useState('');
  useEffect(() => {
    supabase.from('encontros').select('id,titulo,data_inicio').eq('tipo', 'encontro').order('data_inicio', { ascending: false }).limit(12)
      .then(({ data }) => setEncs(data || []));
    encontroAtual().then((e) => e && setSel((s) => s || e.id));
  }, []);
  if (!encs.length) return null;
  const escolhido = sel || encs[0].id;
  return (
    <div className="card stack" style={{ gap: 8 }}>
      <b>🖨 Imprimir as fichas de um encontro</b>
      <span className="small muted">Todas as folhas de acompanhamento de quem confirmou presença, de uma vez, por acompanhador.</span>
      <div className="row" style={{ gap: 8 }}>
        <select className="i" style={{ flex: '1 1 220px' }} value={escolhido} onChange={(e) => setSel(e.target.value)} aria-label="Encontro">
          {encs.map((e) => <option key={e.id} value={e.id}>{e.titulo} · {dt(e.data_inicio)}</option>)}
        </select>
        <Link className="btn primary" to={`/imprimir-encontro/${escolhido}`}>Ver e imprimir</Link>
      </div>
    </div>
  );
}
