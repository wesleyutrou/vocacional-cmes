import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { supabase, idade, urlArquivo } from '../../lib/supabase.js';
import { useAuth } from '../../lib/auth.jsx';
import { encontroAtual } from '../../lib/encontros.js';
import { BLOCOS, CHEGADAS, MOTIVOS_SAIDA, TIPOS_ATENDIMENTO, dt, linkWhatsApp, mensagemAprovacao, valorContribuicao } from '../../lib/config.js';
import Voltar from '../../components/Voltar.jsx';
import EditarFicha from '../../components/EditarFicha.jsx';
import ResumoVocacionado from '../../components/ResumoVocacionado.jsx';
import BotaoPix from '../../components/BotaoPix.jsx';
import Avatar from '../../components/Avatar.jsx';
import TrilhaAba from '../../components/TrilhaAba.jsx';

const ROTULOS = {
  ens_fundamental: 'Ensino fundamental', ens_medio: 'Ensino médio', ens_superior: 'Ensino superior', graduacao: 'Graduação', cursos: 'Cursos',
  trabalha: 'Trabalha/trabalhou', trabalho: 'Profissão e tempo', pai_nome: 'Pai', pai_idade: 'Idade do pai', pai_profissao: 'Formação/profissão do pai',
  mae_nome: 'Mãe', mae_idade: 'Idade da mãe', mae_profissao: 'Formação/profissão da mãe', irmaos: 'Irmãos', posicao: 'Posição entre irmãos',
  pratica_familia: 'Prática religiosa da família', paroquia: 'Paróquia', diocese: 'Diocese', sacramentos: 'Sacramentos', caminhada: 'Caminhada',
  pastoral: 'Pastoral/movimento', outra_religiao: 'Outra religião', outra_religiao_qual: 'Qual religião', acomp_outra: 'Acompanhamento em outra congregação',
  acomp_outra_qual: 'Qual congregação', deseja_padre: 'Deseja ser padre', medicamento: 'Medicamento contínuo', alergias: 'Alergias/alimentação',
  hobbies: 'Esportes e hobbies', autoriza_imagem: 'Autoriza uso de imagem',
  motivo_ausencia: 'Motivo de não vir', motivo_ausencia_detalhe: 'Sobre o motivo', pagar_agora: 'Pagar pela ficha', sabe_chegar: 'Sabe chegar ao sítio', fora_periodo: 'Chega ou sai fora do período',
};

export default function Vocacionado() {
  const { id } = useParams();
  const { gestor, perfil } = useAuth();
  const nav = useNavigate();
  const [v, setV] = useState(undefined);
  const [enc, setEnc] = useState(null);
  const [dados, setDados] = useState({ presencas: [], atendimentos: [], experiencias: [], observacoes: [], alertas: [] });
  const [equipe, setEquipe] = useState([]);
  const [busca] = useSearchParams();
  const [tab, setTab] = useState(busca.get('aba') || 'historico');
  const [extra, setExtra] = useState(false);
  const [novaObs, setNovaObs] = useState('');
  const [exp, setExp] = useState({ inicio: '', fim: '' });
  const [expForm, setExpForm] = useState(false);
  const [saida, setSaida] = useState(null);
  const [msg, setMsg] = useState('');
  const [editando, setEditando] = useState(busca.get('editar') === '1');
  const [salvo, setSalvo] = useState(false);

  async function carregar() {
    const { data } = await supabase.from('vocacionados').select('*').eq('id', id).single();
    setV(data || null);
    const [p, a, x, o, al] = await Promise.all([
      supabase.from('presencas').select('*, encontros(titulo,data_inicio)').eq('vocacionado_id', id),
      supabase.from('atendimentos').select('*, encontros(titulo), profiles:acompanhador_id(nome)').eq('vocacionado_id', id).order('data', { ascending: false }),
      supabase.from('experiencias').select('*').eq('vocacionado_id', id).order('inicio'),
      supabase.from('observacoes').select('*, profiles:autor_id(nome)').eq('vocacionado_id', id).order('criado_em', { ascending: false }),
      supabase.from('alertas').select('*').eq('vocacionado_id', id).eq('resolvido', false),
    ]);
    setDados({ presencas: p.data || [], atendimentos: a.data || [], experiencias: x.data || [], observacoes: o.data || [], alertas: al.data || [] });
  }
  useEffect(() => {
    carregar(); encontroAtual({ incluirFechado: true }).then(setEnc);
    supabase.from('profiles').select('id,nome,papel').eq('ativo', true).order('nome').then(({ data }) => setEquipe(data || []));
  }, [id]); // eslint-disable-line

  if (v === undefined) return <p className="muted">Carregando…</p>;
  if (!v) return <div className="card">Vocacionado não encontrado ou sem acesso.</div>;

  const atendEnc = enc && dados.atendimentos.find((a) => a.encontro_id === enc.id && a.finalizado);
  const ativo = v.status === 'ativo' || v.status === 'espera';
  const linkPre = `${window.location.origin}${window.location.pathname}#/pre-ficha/${v.token}`;
  const chegada = CHEGADAS.find((c) => c.id === v.como_chega);

  async function atualizar(patch) { await supabase.from('vocacionados').update(patch).eq('id', id); carregar(); }
  async function resolverAlerta(aid) { await supabase.from('alertas').update({ resolvido: true, resolvido_em: new Date().toISOString() }).eq('id', aid); carregar(); }
  async function salvarObs() {
    if (!novaObs.trim()) return;
    await supabase.from('observacoes').insert({ vocacionado_id: id, texto: novaObs.trim() }); setNovaObs(''); carregar();
  }
  async function salvarExp() {
    if (!exp.inicio || !exp.fim) return setMsg('Informe o início e o fim da experiência.');
    await supabase.from('experiencias').insert({ vocacionado_id: id, inicio: exp.inicio, fim: exp.fim });
    setExp({ inicio: '', fim: '' }); setExpForm(false); setMsg(''); carregar();
  }
  async function salvarSaida() {
    if (!saida?.motivo) return;
    await atualizar({ status: saida.motivo === 'Ingressou no Instituto' ? 'ingressou' : 'saiu', motivo_saida: saida.motivo, saida_detalhe: saida.detalhe || null });
    setSaida(null);
  }
  async function verComprovante() { const u = await urlArquivo('comprovantes', v.comprovante_path); if (u) window.open(u, '_blank', 'noopener'); }
  async function verFolha(p) { const u = await urlArquivo('folhas', p); if (u) window.open(u, '_blank', 'noopener'); }

  const pf = v.pre_ficha || {};
  return (
    <div className="stack">
      <Voltar para="/vocacionados" rotulo="Voltar para a lista" />
      <div className="row voc-topo" style={{ gap: 14 }}>
        <Avatar nome={v.nome} foto={v.foto_path} lg />
        <div className="stack" style={{ gap: 2, flex: 1 }}>
          <h1 style={{ fontSize: 24 }}>{v.nome}</h1>
          <span className="muted small">{idade(v.nascimento) ?? '?'} anos · {v.cidade}/{v.uf} · WhatsApp {v.whatsapp}</span>
          <span className="row" style={{ gap: 6 }}>
            {v.status === 'ativo' && <span className="pill ok">Vocacionado oficial</span>}
            {v.status === 'espera' && <span className="pill info">Em espera</span>}
            {v.status === 'saiu' && <span className="pill gray">Saiu · {v.motivo_saida}</span>}
            {v.status === 'ingressou' && <span className="pill ok">Ingressou no Instituto</span>}
            <span className="small muted">Acompanhador: {equipe.find((e) => e.id === v.acompanhador_id)?.nome || '—'}</span>
          </span>
        </div>
        {!editando && <button className="btn sm editar-bt" onClick={() => { setEditando(true); setSalvo(false); }}>✎ Editar ficha</button>}
      </div>
      {salvo && !editando && <div className="note ok" role="status">Ficha atualizada.{pf.editado ? ` Edição registrada em nome de ${pf.editado.por || 'equipe'}.` : ''}</div>}
      {editando && <EditarFicha v={v} rotulos={ROTULOS} perfil={perfil} aoCancelar={() => setEditando(false)} aoSalvar={async () => { await carregar(); setEditando(false); setSalvo(true); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />}

      {ativo && (
        <div className="card stack">
          {enc && (atendEnc
            ? <div className="note ok">Atendimento do {enc.numero}º encontro já registrado.</div>
            : <button className="btn primary block" onClick={() => nav(`/atendimento/${id}?encontro=${enc.id}`)}>Iniciar atendimento do {enc.numero}º encontro</button>)}
          <div className="grid2">
            <button className="btn" onClick={() => { setTab('historico'); document.getElementById('abas')?.scrollIntoView({ behavior: 'smooth' }); }}>Ver histórico</button>
            <button className="btn" onClick={() => setExtra(!extra)}>+ Atendimento extra</button>
          </div>
          {extra && <div className="stack" style={{ gap: 6 }}>
            {['experiencia', 'online', 'whatsapp'].map((t) => <button key={t} className="btn sm" onClick={() => nav(`/atendimento/${id}?tipo=${t}`)}>{TIPOS_ATENDIMENTO[t]}</button>)}
          </div>}
        </div>
      )}

      {v.presenca_confirmada && pf.fora_periodo && <div className="note warn"><b>Atenção:</b> pela Ficha 2, ele chega ou vai embora fora do período do encontro ({v.chegada || 'chegada a confirmar'} · saída {v.saida_retiro || 'a confirmar'}). Vale combinar com ele.</div>}
      {dados.observacoes.filter((o) => !o.tratada).map((o) => (
        <div key={o.id} className="note warn"><b>Observação de {o.profiles?.nome || 'Frei Douglas'}</b> · {dt(o.criado_em.slice(0, 10))}<br />{o.texto}</div>
      ))}
      {dados.alertas.length > 0 && (
        <div className="note warn stack" style={{ gap: 8 }}>
          <b>Assuntos ainda não conversados</b>
          {dados.alertas.map((a) => (
            <div key={a.id} className="row" style={{ justifyContent: 'space-between' }}>
              <span>{a.bloco}</span><button className="btn sm" onClick={() => resolverAlerta(a.id)}>Já tratado</button>
            </div>
          ))}
          <span className="small">Visível para o Frei Douglas e o Frei Alex na reunião geral.</span>
        </div>
      )}

      {gestor && (
        <div className="card stack">
          <h3>Gestão</h3>
          <label className="f">Acompanhador
            <select className="i" value={v.acompanhador_id || ''} onChange={(e) => atualizar({ acompanhador_id: e.target.value || null })}>
              <option value="">Sem acompanhador</option>
              {equipe.filter((e) => e.papel !== 'admin').map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
            </select>
          </label>
          <div className="row">
            <Link className="btn sm" to={`/imprimir/${id}`}>Imprimir folha de acompanhamento</Link>
            <a className="btn sm" href={linkWhatsApp(v.whatsapp, mensagemAprovacao({ nome: v.nome, encontro: enc, link: linkPre }))} target="_blank" rel="noreferrer">Reenviar link da pré-ficha</a>
            {v.comprovante_path && <button className="btn sm" onClick={verComprovante}>Ver comprovante</button>}
          </div>
          {v.presenca_confirmada && (
            <div className="row pag" style={{ justifyContent: 'space-between' }}>
              <span><b>Contribuição</b><br /><span className="small muted">{pf.pagamento_confirmado
                ? `Pagamento confirmado em ${dt(pf.pagamento_confirmado.em.slice(0, 10))}${pf.pagamento_confirmado.por ? ` por ${pf.pagamento_confirmado.por}` : ''}`
                : v.comprovante_path ? 'O jovem anexou o comprovante na ficha: confira e confirme.'
                  : pf.pagar_agora === 'nao' ? `Vai pagar depois e enviar o comprovante pelo WhatsApp.${pf.pix_enviado_em ? ` Chave Pix enviada em ${dt(pf.pix_enviado_em.slice(0, 10))}${pf.pix_enviado_por ? ` por ${pf.pix_enviado_por}` : ''}.` : ' Ainda não recebeu a chave Pix.'}` : 'Ainda sem comprovante.'}</span>
                {!pf.pagamento_confirmado && !v.comprovante_path && <span className="row" style={{ gap: 8, marginTop: 6 }}><BotaoPix v={v} valor={valorContribuicao(enc)} quem={perfil?.nome} aoEnviar={carregar} rotulo={pf.pix_enviado_em ? 'Enviar a chave Pix de novo' : 'Enviar a chave Pix pelo WhatsApp'} className={pf.pix_enviado_em ? 'btn sm' : 'btn sm primary'} /></span>}</span>
              {pf.pagamento_confirmado
                ? <button className="linkbtn" onClick={() => atualizar({ pre_ficha: { ...pf, pagamento_confirmado: null } })}>Desfazer</button>
                : <button className="btn sm primary" onClick={() => atualizar({ pre_ficha: { ...pf, pagamento_confirmado: { em: new Date().toISOString(), por: perfil?.nome || '' } } })}>Confirmar pagamento</button>}
            </div>
          )}
          <label className="f">Nova observação para o acompanhador
            <textarea className="i" value={novaObs} onChange={(e) => setNovaObs(e.target.value)} placeholder="Ex.: faltou entender a relação com a família." />
          </label>
          <button className="btn sm" onClick={salvarObs} disabled={!novaObs.trim()}>Salvar observação</button>
        </div>
      )}

      <div id="abas" className="tabs" role="tablist">
        {[['historico', 'Histórico'], ['trilha', 'Trilha'], ['ficha', 'Pré-ficha'], ['exp', 'Experiência vocacional']].map(([k, r]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{r}</button>
        ))}
      </div>

      {tab === 'historico' && (
        <div className="stack">
          <ResumoVocacionado v={v} dados={dados} />
          <div className="card stack">
            <h3>Presenças</h3>
            {dados.presencas.length === 0 && <span className="muted">Nenhuma presença registrada.</span>}
            <div className="list">
              {[...dados.presencas].sort((a, b) => (a.encontros?.data_inicio || '').localeCompare(b.encontros?.data_inicio || '')).map((p) => (
                <div key={p.id} className="row" style={{ justifyContent: 'space-between' }}>
                  <span>{p.encontros?.titulo} <span className="muted small">· {dt(p.encontros?.data_inicio)}</span></span>
                  {p.presente ? <span className="pill ok">Presente</span> : <span className="pill warn">Faltou{p.motivo ? ` · ${p.motivo}` : ''}</span>}
                </div>
              ))}
            </div>
          </div>
          <div className="card stack">
            <h3>Atendimentos</h3>
            {dados.atendimentos.length === 0 && <span className="muted">Nenhum atendimento registrado.</span>}
            {dados.atendimentos.map((a) => (
              <details key={a.id} className="blk">
                <summary style={{ cursor: 'pointer' }}><b>{a.encontros?.titulo || TIPOS_ATENDIMENTO[a.tipo]}</b> <span className="muted small">· {dt(a.data)} · {a.profiles?.nome}{a.finalizado ? '' : ' · rascunho'}</span></summary>
                <div className="stack" style={{ marginTop: 10, gap: 8 }}>
                  {(a.blocos || []).map((b, i) => (
                    <div key={i}><b className="small">{i + 1}. {b.bloco || BLOCOS[i]?.nome}</b><br />
                      <span className={b.texto ? '' : 'muted small'}>{b.texto || (b.conversado === false ? 'Não conversado.' : 'Em branco.')}</span></div>
                  ))}
                  {a.foto_folha_path && <button className="btn sm" onClick={() => verFolha(a.foto_folha_path)}>Ver foto da folha</button>}
                </div>
              </details>
            ))}
          </div>
        </div>
      )}

      {tab === 'trilha' && <TrilhaAba v={v} equipe={equipe} />}

      {tab === 'ficha' && (
        <div className="card stack">
          {!v.pre_ficha_em ? <span className="muted">O jovem ainda não enviou a pré-ficha.</span> : <>
            <span className="small muted">Enviada em {dt(v.pre_ficha_em.slice(0, 10))}{pf.editado ? ` · editada por ${pf.editado.por || 'equipe'} em ${dt(pf.editado.em.slice(0, 10))}` : ''}</span>
            <div className="note info">Presença: {v.presenca_confirmada ? 'confirmada' : `não virá${pf.motivo_ausencia ? ` (${pf.motivo_ausencia}${pf.motivo_ausencia_detalhe ? `: ${pf.motivo_ausencia_detalhe}` : ''})` : ''}`}{v.chegada ? ` · chegada: ${v.chegada}` : ''}{v.saida_retiro ? ` · saída: ${v.saida_retiro}` : ''}{chegada ? ` · ${chegada.nome}` : ''}</div>
            {pf.fora_periodo && <div className="note warn"><b>Chega ou sai fora do período do encontro.</b> Combine com ele os horários (o ideal é chegar até a noite da véspera e ficar até o fim).</div>}
            <div className="scroll"><table className="tbl"><tbody>
              {Object.keys(ROTULOS).filter((k) => pf[k] !== undefined && pf[k] !== '' && !(Array.isArray(pf[k]) && !pf[k].length)).map((k) => (
                <tr key={k}><th style={{ width: '40%' }}>{ROTULOS[k]}</th><td>{Array.isArray(pf[k]) ? pf[k].join(', ') : pf[k] === true ? 'Sim' : pf[k] === false ? 'Não' : String(pf[k])}</td></tr>
              ))}
            </tbody></table></div>
          </>}
        </div>
      )}

      {tab === 'exp' && (
        <div className="card stack">
          {dados.experiencias.length === 0 && <span className="muted">Prevista a partir de agosto, depois do 3º ou 4º encontro. Agende quando chegar o momento.</span>}
          {dados.experiencias.map((x) => <div key={x.id} className="blk">Experiência vocacional de <b>{dt(x.inicio)} a {dt(x.fim)}</b></div>)}
          {expForm ? <>
            <div className="grid2">
              <label className="f">Início<input className="i" type="date" value={exp.inicio} onChange={(e) => setExp({ ...exp, inicio: e.target.value })} /></label>
              <label className="f">Fim<input className="i" type="date" value={exp.fim} onChange={(e) => setExp({ ...exp, fim: e.target.value })} /></label>
            </div>
            {msg && <div className="note warn">{msg}</div>}
            <button className="btn primary" onClick={salvarExp}>Salvar experiência</button>
          </> : ativo && <button className="btn" onClick={() => setExpForm(true)}>+ Agendar experiência vocacional</button>}
        </div>
      )}

      {ativo && (
        <div className="card stack">
          {saida ? <>
            <label className="f">Motivo da saída
              <select className="i" value={saida.motivo || ''} onChange={(e) => setSaida({ ...saida, motivo: e.target.value })}><option value="">Selecione</option>{MOTIVOS_SAIDA.map((m) => <option key={m}>{m}</option>)}</select>
            </label>
            <label className="f">Detalhe (opcional)<input className="i" value={saida.detalhe || ''} onChange={(e) => setSaida({ ...saida, detalhe: e.target.value })} /></label>
            <div className="row"><button className="btn danger" onClick={salvarSaida} disabled={!saida.motivo}>Registrar saída</button><button className="btn" onClick={() => setSaida(null)}>Cancelar</button></div>
          </> : <button className="linkbtn" style={{ color: 'var(--fire)' }} onClick={() => setSaida({})}>Registrar saída do processo</button>}
        </div>
      )}
    </div>
  );
}
