import { useEffect, useState } from 'react';
import { supabase, idade } from '../../lib/supabase.js';
import { useAuth } from '../../lib/auth.jsx';
import { encontroAtual } from '../../lib/encontros.js';
import { dt, linkWhatsApp, mensagemAcolhimento, mensagemAprovacao } from '../../lib/config.js';
import Avatar from '../../components/Avatar.jsx';

const ENSINO = { completo: 'Concluído', cursando: 'Cursando', incompleto: 'Não concluído' };
const dataBr = (iso) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '—');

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

const ABAS = [['pre_aprovada', 'Pré-aprovadas'], ['outras', 'Reprovadas pela triagem / em espera'], ['decididas', 'Já decididas']];

export default function Fichas() {
  const { perfil } = useAuth();
  const [aba, setAba] = useState('pre_aprovada');
  const [lista, setLista] = useState(null);
  const [equipe, setEquipe] = useState([]);
  const [enc, setEnc] = useState(null);
  const [acomp, setAcomp] = useState({});
  const [whats, setWhats] = useState({});
  const [motivo, setMotivo] = useState({});
  const [erro, setErro] = useState('');

  async function carregar() {
    let q = supabase.from('inscricoes').select('*').order('criado_em', { ascending: false }).limit(200);
    if (aba === 'pre_aprovada') q = q.eq('status', 'nova').eq('triagem', 'pre_aprovada');
    else if (aba === 'outras') q = q.eq('status', 'nova').neq('triagem', 'pre_aprovada');
    else q = q.neq('status', 'nova');
    const { data } = await q;
    setLista(data || []);
  }
  useEffect(() => { setLista(null); carregar(); }, [aba]); // eslint-disable-line
  useEffect(() => {
    supabase.from('profiles').select('id,nome,papel').eq('ativo', true).neq('papel', 'admin').order('nome').then(({ data }) => setEquipe(data || []));
    encontroAtual().then(setEnc);
  }, []);

  async function aprovar(i) {
    setErro('');
    const { data: vid, error } = await supabase.rpc('aprovar_inscricao', { p_inscricao: i.id, p_acompanhador: acomp[i.id] || null });
    if (error) return setErro('Não foi possível aprovar. Tente de novo.');
    const { data: v } = await supabase.from('vocacionados').select('token').eq('id', vid).single();
    const link = `${window.location.origin}${window.location.pathname}#/pre-ficha/${v.token}`;
    setWhats({ ...whats, [i.id]: linkWhatsApp(i.whatsapp, mensagemAprovacao({ nome: i.nome, encontro: enc, link })) });
    carregar();
  }
  async function reprovar(i) {
    setErro('');
    const m = motivo[i.id] ?? i.motivo_triagem ?? '';
    const { error } = await supabase.from('inscricoes').update({ status: 'reprovada', motivo_reprovacao: m || null, decidido_por: perfil.id, decidido_em: new Date().toISOString() }).eq('id', i.id);
    if (error) return setErro('Não foi possível registrar. Tente de novo.');
    setWhats({ ...whats, [i.id]: linkWhatsApp(i.whatsapp, mensagemAcolhimento({ nome: i.nome, motivo: m })) });
    carregar();
  }

  const decididos = Object.keys(whats);
  return (
    <div className="stack">
      <h1>Fichas de inscrição</h1>
      <div className="tabs" role="tablist">{ABAS.map(([k, r]) => <button key={k} role="tab" aria-selected={aba === k} className={aba === k ? 'on' : ''} onClick={() => setAba(k)}>{r}</button>)}</div>
      {erro && <div className="note warn">{erro}</div>}

      {decididos.length > 0 && (
        <div className="note ok stack" style={{ gap: 8 }}>
          <b>Falta enviar a mensagem no WhatsApp:</b>
          {decididos.map((id) => (
            <a key={id} className="btn sm" href={whats[id]} target="_blank" rel="noreferrer" onClick={() => setTimeout(() => setWhats((w) => { const n = { ...w }; delete n[id]; return n; }), 500)}>
              Abrir WhatsApp com a mensagem pronta
            </a>
          ))}
        </div>
      )}

      {lista === null && <p className="muted">Carregando…</p>}
      {lista && lista.length === 0 && <div className="card muted">Nenhuma ficha aqui.</div>}

      {(lista || []).map((i) => (
        <article key={i.id} className="card stack">
          <div className="row" style={{ gap: 12 }}>
            <Avatar nome={i.nome} foto={i.foto_path} />
            <div style={{ flex: 1 }}>
              <b>{i.nome}</b>
              <div className="small muted">{idade(i.nascimento)} anos · {i.cidade}/{i.uf} · enviada em {dt(i.criado_em.slice(0, 10))}</div>
            </div>
            {i.triagem === 'pre_aprovada' && <span className="pill ok">Pré-aprovada</span>}
            {i.triagem === 'pre_reprovada' && <span className="pill warn">{i.motivo_triagem}</span>}
            {i.triagem === 'em_espera' && <span className="pill info">{i.motivo_triagem}</span>}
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
            <span className={'pill ' + (i.status === 'aprovada' ? 'ok' : 'gray')}>{i.status === 'aprovada' ? 'Aprovada' : `Não aprovada${i.motivo_reprovacao ? ' · ' + i.motivo_reprovacao : ''}`} em {dt(i.decidido_em?.slice(0, 10))}</span>
          )}
        </article>
      ))}
    </div>
  );
}
