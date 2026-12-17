import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { supabase, enviarArquivo } from '../../lib/supabase.js';
import { BLOCOS, BLOCO_LIVRE, ROTEIRO_LIVRE, MOTIVOS_AUSENCIA, TIPOS_ATENDIMENTO } from '../../lib/config.js';
import { jaPassaramDoPrimeiro } from '../../lib/seguimento.js';
import { useDitado } from '../../lib/ditado.js';
import Avatar from '../../components/Avatar.jsx';
import AudioResumo from '../../components/AudioResumo.jsx';
import { groqPronta } from '../../lib/groq.js';

const vazio = (livre = false) => (livre ? [BLOCO_LIVRE] : BLOCOS).map((b) => ({ bloco: b.nome, texto: '', conversado: null }));
const ehLivre = (bs) => bs.length === 1 && bs[0].bloco === BLOCO_LIVRE.nome;
const temTexto = (b) => (b.texto || '').trim().length > 0;

export default function Atendimento() {
  const { vocId } = useParams();
  const [qs] = useSearchParams();
  const encontroId = qs.get('encontro');
  const tipo = encontroId ? 'encontro' : qs.get('tipo') || 'online';
  const nav = useNavigate();
  const chave = `rascunho:${vocId}:${encontroId || tipo}`;

  const [v, setV] = useState(null);
  const [enc, setEnc] = useState(null);
  const [obs, setObs] = useState([]);
  const [alertasAbertos, setAlertasAbertos] = useState([]);
  const [etapa, setEtapa] = useState(encontroId ? null : 'escolha'); // com encontro: espera saber se a presença já foi marcada
  const [caminho, setCaminho] = useState([]); // as etapas por onde passou, para o "Voltar" desfazer um passo de cada vez
  const [presente, setPresente] = useState(null);
  const [presencaJa, setPresencaJa] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [rascunho] = useState(() => { try { return JSON.parse(localStorage.getItem(chave)); } catch { return null; } });
  const [blocos, setBlocos] = useState(() => rascunho || vazio());
  // 1º encontro: os 9 blocos. Depois dele: conversa livre, um "Resumo do encontro" só. (null enquanto descobre)
  const [livre, setLivre] = useState(() => (rascunho?.some((b) => (b.texto || '').trim()) ? ehLivre(rascunho) : null));
  const [pendentesTratados, setPendentesTratados] = useState(false);
  const LISTA = livre ? [BLOCO_LIVRE] : BLOCOS;
  const [idx, setIdx] = useState(0);
  const [fotoPath, setFotoPath] = useState(null);
  const [obsTratada, setObsTratada] = useState(false);
  const [verificar, setVerificar] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const [dica, setDica] = useState(false);
  const taRef = useRef(null);
  const [audioPronto, setAudioPronto] = useState(false); // a integração com a Groq está ligada?
  const [transcricao, setTranscricao] = useState('');
  const [doAudio, setDoAudio] = useState([]); // blocos preenchidos pelo áudio-resumo
  const [audios, setAudios] = useState(0); // quantos áudios-resumo já entraram nesta ficha
  const [completou, setCompletou] = useState(null); // quantos blocos o último áudio extra preencheu

  useEffect(() => {
    supabase.from('vocacionados').select('id,nome,foto_path').eq('id', vocId).single().then(({ data }) => setV(data));
    supabase.from('observacoes').select('*').eq('vocacionado_id', vocId).eq('tratada', false).then(({ data }) => setObs(data || []));
    supabase.from('alertas').select('*').eq('vocacionado_id', vocId).eq('resolvido', false).then(({ data }) => setAlertasAbertos(data || []));
    // já passou do 1º encontro? (se havia rascunho com texto, vale o formato do rascunho)
    (async () => {
      const e = encontroId ? (await supabase.from('encontros').select('*').eq('id', encontroId).single()).data : null;
      const ja = (await jaPassaramDoPrimeiro([vocId], e)).has(vocId);
      setLivre((l) => (l === null ? ja : l));
    })();
    if (encontroId) {
      supabase.from('encontros').select('*').eq('id', encontroId).single().then(({ data }) => setEnc(data));
      supabase.from('presencas').select('*').eq('vocacionado_id', vocId).eq('encontro_id', encontroId).maybeSingle()
        .then(({ data }) => {
          if (data) { setPresente(data.presente); setMotivo(data.motivo || ''); }
          setPresencaJa(data?.presente === true);
          // presença já marcada (pela secretaria ou pelo acompanhador): vai direto para a ficha
          setEtapa((e) => e ?? (data?.presente === true ? 'escolha' : 'presenca'));
        });
    }
  }, [vocId, encontroId]);

  useEffect(() => { groqPronta().then(setAudioPronto); }, []);

  useEffect(() => { try { localStorage.setItem(chave, JSON.stringify(blocos)); } catch { /* sem armazenamento */ } }, [blocos, chave]);
  // ajusta os blocos ao formato (9 blocos ou resumo livre) assim que ele é conhecido
  useEffect(() => {
    if (livre === null) return;
    setBlocos((bs) => (ehLivre(bs) === livre ? bs : livre
      ? [{ bloco: BLOCO_LIVRE.nome, texto: bs.filter(temTexto).map((b) => `${b.bloco}: ${b.texto.trim()}`).join('\n'), conversado: null }]
      : (bs.some(temTexto) ? bs : vazio(false))));
  }, [livre]);

  // avançar guarda a etapa atual; "Voltar" volta um passo (na leitura, um bloco de cada vez) e, no começo, sai para a ficha.
  // Nada se perde ao voltar: os blocos ficam no rascunho deste aparelho até finalizar.
  const temHistorico = (window.history.state?.idx ?? 0) > 0;
  const ir = (nova) => { setCaminho((c) => [...c, etapa]); setEtapa(nova); setErro(''); window.scrollTo(0, 0); };
  function voltar() {
    ditado.parar?.(); setErro(''); setVerificar(false);
    if (etapa === 'leitura' && idx > 0) return setIdx(idx - 1);
    if (!caminho.length) return temHistorico ? nav(-1) : nav(`/vocacionado/${vocId}`); // volta para onde veio (a lista ou a ficha)
    const anterior = caminho[caminho.length - 1];
    setCaminho((c) => c.slice(0, -1));
    if (anterior === 'leitura') setIdx(LISTA.length - 1);
    setEtapa(anterior); window.scrollTo(0, 0);
  }
  const rotuloVoltar = etapa === 'leitura' && idx > 0 ? 'Bloco anterior'
    : !caminho.length ? (temHistorico ? 'Voltar' : 'Voltar para a ficha')
      : { presenca: 'Voltar para a presença', escolha: 'Voltar para a escolha', leitura: 'Voltar para a leitura', audio: 'Voltar para a escolha', revisao: 'Voltar para a revisão' }[caminho[caminho.length - 1]] || 'Voltar';

  const setBloco = (i, patch) => setBlocos((bs) => bs.map((b, j) => (j === i ? { ...b, ...patch } : b)));
  const ditado = useDitado((t) => setBlocos((bs) => bs.map((b, j) => (j === idx ? { ...b, texto: (b.texto ? b.texto.trim() + ' ' : '') + t, conversado: true } : b))));

  async function salvarPresenca() {
    setErro('');
    if (presente === null) return setErro('Marque se o vocacionado esteve presente.');
    const { error } = await supabase.from('presencas').upsert({ vocacionado_id: vocId, encontro_id: encontroId, presente, motivo: presente ? null : motivo || null }, { onConflict: 'vocacionado_id,encontro_id' });
    if (error) return setErro('Não foi possível salvar a presença.');
    if (presente) ir('escolha'); else nav(`/vocacionado/${vocId}`, { replace: true });
  }

  async function aoFotografar(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setSalvando(true); setErro('');
    try { setFotoPath(await enviarArquivo('folhas', file, `${vocId}/`)); ir('leitura'); setIdx(0); }
    catch { setErro('Não foi possível enviar a foto. Tente de novo ou leia bloco a bloco.'); }
    finally { setSalvando(false); }
  }

  // O texto do áudio-resumo entra nos blocos (somando ao que já estava escrito) e vai direto para a revisão.
  function aplicarAudio({ transcricao: t, blocos: bl }) {
    if (livre) {
      // resumo único; se a função do servidor ainda for a antiga (9 blocos), junta o que veio; sem nada, usa a transcrição
      const doResumo = (bl || []).find((x) => x.bloco === BLOCO_LIVRE.nome)?.texto?.trim()
        || (bl || []).filter((x) => x.texto?.trim()).map((x) => x.texto.trim()).join('\n') || (t || '').trim();
      const antes = blocos[0]?.texto?.trim();
      setBlocos([{ bloco: BLOCO_LIVRE.nome, texto: antes && doResumo ? `${antes}\n${doResumo}` : antes || doResumo, conversado: doResumo || antes ? true : null }]);
      if (doResumo) setDoAudio([0]);
      setAudios((n) => n + 1);
      setTranscricao((ant) => (ant && t ? `${ant}\n\n— Áudio seguinte —\n${t}` : ant || t || ''));
      setCompletou(null);
      setCaminho((c) => c.filter((x) => x !== 'audio' && x !== 'revisao'));
      setEtapa('revisao'); window.scrollTo(0, 0);
      return;
    }
    const novos = [];
    let antesVazios = 0;
    const atualizados = blocos.map((b, i) => {
      const txt = (bl || []).find((x) => x.bloco === b.bloco)?.texto?.trim();
      if (!txt) return b;
      novos.push(i);
      if (!temTexto(b)) antesVazios++;
      return { ...b, texto: b.texto?.trim() ? b.texto.trim() + '\n' + txt : txt, conversado: true };
    });
    setBlocos(atualizados);
    // um 2º (3º…) áudio soma ao que já veio: marcas "Do áudio" e transcrições se acumulam
    setDoAudio((d) => [...new Set([...d, ...novos])]);
    setAudios((n) => n + 1);
    setTranscricao((ant) => (ant && t ? `${ant}\n\n— Áudio seguinte —\n${t}` : ant || t || ''));
    setCompletou(audios > 0 ? antesVazios : null);
    setCaminho((c) => c.filter((x) => x !== 'audio' && x !== 'revisao')); // voltar da revisão leva à escolha, não a gravar de novo
    setEtapa('revisao'); window.scrollTo(0, 0);
  }

  function tocarMicrofone() {
    if (ditado.ouvindo) return ditado.parar();
    const ok = ditado.iniciar();
    if (!ok) { setDica(true); taRef.current?.focus(); }
  }

  function avancar(emBranco) {
    ditado.parar();
    if (emBranco) setBloco(idx, { texto: '', conversado: null });
    if (idx >= LISTA.length - 1) ir('revisao'); else setIdx(idx + 1);
  }

  const pendentes = blocos.map((b, i) => i).filter((i) => !temTexto(blocos[i]) && blocos[i].conversado !== false);

  async function finalizar() {
    setErro('');
    if (livre && !temTexto(blocos[0] || {})) return setErro('Escreva o resumo do encontro antes de finalizar.');
    if (!livre && pendentes.length) { setVerificar(true); return; }
    setSalvando(true);
    try {
      const final = blocos.map((b) => ({ bloco: b.bloco, texto: (b.texto || '').trim(), conversado: temTexto(b) ? true : false }));
      const { data: at, error } = await supabase.from('atendimentos').insert({
        vocacionado_id: vocId, encontro_id: encontroId || null, tipo, blocos: final, foto_folha_path: fotoPath, finalizado: true,
      }).select('id').single();
      if (error) throw error;
      const naoConversados = livre ? [] : final.filter((b) => !b.conversado).map((b) => b.bloco);
      if (naoConversados.length) {
        await supabase.from('alertas').insert(naoConversados.map((bloco) => ({ vocacionado_id: vocId, atendimento_id: at.id, bloco })));
      }
      const tratados = livre ? (pendentesTratados ? alertasAbertos : []) : alertasAbertos.filter((a) => final.find((b) => b.bloco === a.bloco && b.conversado));
      if (tratados.length) await supabase.from('alertas').update({ resolvido: true, resolvido_em: new Date().toISOString() }).in('id', tratados.map((a) => a.id));
      if (obsTratada && obs.length) await supabase.from('observacoes').update({ tratada: true, tratada_em: new Date().toISOString() }).in('id', obs.map((o) => o.id));
      try { localStorage.removeItem(chave); } catch { /* ok */ }
      nav(`/vocacionado/${vocId}`, { replace: true });
    } catch { setErro('Não foi possível salvar. Confira a conexão e tente de novo: nada do que você escreveu foi perdido.'); }
    finally { setSalvando(false); }
  }

  const titulo = enc ? enc.titulo : TIPOS_ATENDIMENTO[tipo];
  const atual = blocos[idx] || blocos[0];

  return (
    <div className="stack narrow" style={{ margin: '0 auto', width: '100%' }}>
      <button type="button" className="voltar" onClick={voltar} disabled={salvando}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
        {rotuloVoltar}
      </button>
      <div className="row" style={{ gap: 12 }}>
        <Avatar nome={v?.nome || ''} foto={v?.foto_path} />
        <div><b>{v?.nome || '…'}</b><div className="small muted">{titulo}</div></div>
      </div>

      {obs.map((o) => <div key={o.id} className="note warn"><b>Observação do Frei Douglas</b><br />{o.texto}</div>)}
      {alertasAbertos.length > 0 && etapa !== 'revisao' && (
        <div className="note warn"><b>Assuntos pendentes de atendimentos anteriores:</b> {[...new Set(alertasAbertos.map((a) => a.bloco))].join(', ')}</div>
      )}

      {etapa === 'presenca' && (
        <div className="card stack">
          <h3>Presença no encontro</h3>
          <div className="seg">
            <button className={presente === true ? 'on-ok' : ''} onClick={() => setPresente(true)}>Presente</button>
            <button className={presente === false ? 'on-warn' : ''} onClick={() => setPresente(false)}>Faltou</button>
          </div>
          {presente === false && <div className="stack" style={{ gap: 6 }}>
            <span className="small" style={{ color: 'var(--fire)', fontWeight: 500 }}>Motivo da ausência</span>
            <div className="chips">{MOTIVOS_AUSENCIA.map((m) => <button key={m} className={motivo === m ? 'on' : ''} onClick={() => setMotivo(m)}>{m}</button>)}</div>
          </div>}
          {erro && <div className="note warn">{erro}</div>}
          <button className="btn primary block" onClick={salvarPresenca}>{presente === false ? 'Salvar ausência' : 'Continuar'}</button>
        </div>
      )}

      {etapa === null && <p className="muted">Carregando…</p>}

      {etapa === 'escolha' && livre === null && <p className="muted">Carregando…</p>}
      {etapa === 'escolha' && livre !== null && (
        <div className="stack">
          {encontroId && presencaJa && !caminho.includes('presenca') && (
            <div className="note ok row" style={{ justifyContent: 'space-between', gap: 8 }}>
              <span>✓ Presença já marcada no encontro.</span>
              <button className="linkbtn" onClick={() => ir('presenca')}>Corrigir</button>
            </div>
          )}
          <div className={'note ' + (livre ? 'info' : 'ok')} style={{ display: 'grid', gap: 4 }}>
            {livre
              ? <><b>Conversa livre: resumo do encontro</b><span className="small">Ele já passou pelo 1º encontro. Em vez dos 9 blocos, a ficha é um resumo só: as trilhas, como ele está, como está sendo o processo e o que você achar importante.</span></>
              : <><b>1º encontro: os 9 blocos</b><span className="small">Família, trabalho, fé, saúde… as perguntas básicas do verso da folha.</span></>}
            {!blocos.some(temTexto) && <button className="linkbtn" style={{ justifySelf: 'start' }} onClick={() => setLivre(!livre)}>{livre ? 'Ele ainda não fez a ficha básica? Usar os 9 blocos' : 'Já não é o 1º encontro dele? Usar o resumo livre'}</button>}
          </div>
          <p className="muted">Depois da conversa, registre o verso da folha de acompanhamento.</p>
          <label className="item" style={{ borderColor: 'var(--gold)', background: 'var(--gold-soft)' }}>
            <input type="file" accept="image/*" capture="environment" onChange={aoFotografar} style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }} />
            <span className="num" style={{ width: 44, height: 44, borderRadius: 12 }}>📷</span>
            <span><b>Fotografar o verso da folha</b><br /><span className="small muted">A foto fica guardada junto do atendimento</span></span>
          </label>
          <button className="item" onClick={() => { ir('leitura'); setIdx(0); }}>
            <span className="num" style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--info-mid)' }}>🎙</span>
            <span><b>{livre ? 'Ler ou escrever o resumo' : 'Ler a folha bloco a bloco'}</b><br /><span className="small muted">Você fala e o texto aparece escrito</span></span>
          </button>
          {audioPronto && (
            <button className="item" onClick={() => ir('audio')}>
              <span className="num" style={{ width: 44, height: 44, borderRadius: 12, background: '#2b1d10' }}><span className="ar-ponto" aria-hidden="true" /></span>
              <span><b>Gravar o meu áudio-resumo</b><br /><span className="small muted">{livre ? 'Você fala como foi o encontro, o texto chega escrito e você revisa' : 'Você fala o resumo, o texto chega nos 9 blocos e você revisa'}</span></span>
            </button>
          )}
          {salvando && <p className="muted">Enviando a foto…</p>}
          {erro && <div className="note warn">{erro}</div>}
        </div>
      )}

      {etapa === 'audio' && <AudioResumo livre={!!livre} onPronto={aplicarAudio} onCancelar={voltar} faltam={audios > 0 ? blocos.filter((b) => !temTexto(b)).map((b) => b.bloco) : null} />}

      {etapa === 'leitura' && (
        <div className="stack">
          {fotoPath && idx === 0 && <div className="note ok">Foto da folha guardada. Agora leia em voz alta o que anotou em cada bloco.</div>}
          {!livre && <div className="dots" aria-hidden="true">{BLOCOS.map((_, i) => <i key={i} className={i < idx ? 'feito' : i === idx ? 'atual' : ''} />)}</div>}
          {!livre && <span className="small muted">Bloco {idx + 1} de {BLOCOS.length}</span>}
          <div className="card stack">
            <h2>{livre ? BLOCO_LIVRE.nome : `${idx + 1}. ${BLOCOS[idx].nome}`}</h2>
            {livre ? <ul className="small muted" style={{ margin: 0, paddingLeft: 18 }}>{ROTEIRO_LIVRE.map((r) => <li key={r}>{r}</li>)}</ul> : <p className="muted">{BLOCOS[idx].pergunta}</p>}
            <label className="f" htmlFor="bloco-txt">{livre ? 'O resumo' : 'O que você anotou'}</label>
            <textarea id="bloco-txt" ref={taRef} className="i" rows={livre ? 10 : 5} value={atual.texto}
              onChange={(e) => setBloco(idx, { texto: e.target.value, conversado: e.target.value.trim() ? true : null })}
              placeholder="Leia suas anotações deste bloco" />
            {ditado.parcial && <p className="small muted">…{ditado.parcial}</p>}
            <button className={'btn block ' + (ditado.ouvindo ? 'danger ouvindo' : 'blue')} style={{ minHeight: 54 }} onClick={tocarMicrofone}>
              🎙 {ditado.ouvindo ? 'Ouvindo… toque para parar' : 'Toque e leia em voz alta'}
            </button>
            {dica && <div className="note info">Este celular não permite o ditado direto. Toque no campo acima e use o microfone do teclado.</div>}
          </div>
          <div className="grid2" style={{ gridTemplateColumns: 'repeat(2,minmax(0,1fr))' }}>
            {!livre && <button className="btn" onClick={() => avancar(true)}>Ficou em branco</button>}
            <button className="btn primary" style={livre ? { gridColumn: '1 / -1' } : undefined} onClick={() => avancar(false)}>{idx >= LISTA.length - 1 ? 'Revisar ficha' : 'Próximo bloco'}</button>
          </div>
          <button className="linkbtn" onClick={voltar}>{idx > 0 ? 'Voltar ao bloco anterior' : rotuloVoltar}</button>
        </div>
      )}

      {etapa === 'revisao' && (
        <div className="stack">
          {!livre && <div className="card row" style={{ gap: 14 }}>
            <span style={{ fontFamily: 'Lora,serif', fontSize: 30, fontWeight: 600, color: 'var(--ok)' }}>{blocos.filter(temTexto).length}<span className="muted" style={{ fontSize: 16 }}>/{LISTA.length}</span></span>
            <span className="muted small" style={{ flex: 1 }}>{livre ? 'Resumo do encontro. Confira e corrija antes de finalizar.' : 'blocos preenchidos. Confira e corrija antes de finalizar.'}</span>
          </div>}
          {transcricao && (
            <div className="ar-revisar stack" style={{ gap: 8 }}>
              <b>Preenchido a partir do seu áudio-resumo</b>
              <span className="small">{livre ? 'Leia o resumo e corrija o que precisar.' : 'Leia cada bloco marcado “Do áudio” e corrija o que precisar.'} Nada fica salvo até você tocar em <b>Finalizar ficha</b>.</span>
              {completou !== null && <span className="small"><b>O áudio extra {completou ? `completou ${completou} ${completou === 1 ? 'bloco' : 'blocos'}` : 'não trouxe nada novo para os blocos'}.</b> O texto novo entra no fim de cada bloco.</span>}
              <details><summary className="small">Ver a transcrição completa</summary><p className="small ar-transcricao" style={{ whiteSpace: 'pre-line' }}>{transcricao}</p></details>
            </div>
          )}
          {audioPronto && livre && (
            <div className="card stack" style={{ gap: 10 }}>
              <b>Faltou contar alguma coisa?</b>
              <span className="small muted">Grave mais um áudio: o texto novo entra no fim do resumo, nada é apagado.</span>
              <button className="btn block" onClick={() => ir('audio')}>🎙 Gravar mais um áudio</button>
            </div>
          )}
          {audioPronto && !livre && blocos.some((b) => !temTexto(b)) && (
            <div className="card stack" style={{ gap: 10 }}>
              <b>Faltou falar de algum bloco?</b>
              <span className="small muted">Ainda em branco: {blocos.filter((b) => !temTexto(b)).map((b) => b.bloco).join(', ')}. Grave mais um áudio só com o que faltou: o texto novo é somado ao que já está aqui, nada é apagado.</span>
              <button className="btn block" onClick={() => { setVerificar(false); ir('audio'); }}>🎙 Gravar mais um áudio para completar</button>
            </div>
          )}
          {blocos.map((b, i) => {
            const alerta = !temTexto(b) && b.conversado === false;
            return (
              <div key={i} className={'blk' + (temTexto(b) ? '' : alerta ? ' alerta' : ' vazio')}>
                <div className="row" style={{ gap: 10 }}>
                  <span className="num">{i + 1}</span><b style={{ flex: 1 }}>{b.bloco}</b>
                  {doAudio.includes(i) && temTexto(b) && <span className="pill ar-pill">Do áudio</span>}
                  <span className={'pill ' + (temTexto(b) ? 'ok' : alerta ? 'warn' : 'gray')}>{temTexto(b) ? 'Preenchido' : alerta ? 'Não conversado' : 'Em branco'}</span>
                </div>
                <textarea className="i" rows={livre ? 12 : 2} value={b.texto} aria-label={b.bloco}
                  onChange={(e) => setBloco(i, { texto: e.target.value, conversado: e.target.value.trim() ? true : b.conversado === false ? false : null })}
                  placeholder={alerta ? 'Vai gerar alerta para o próximo atendimento' : 'Em branco na folha'} />
              </div>
            );
          })}

          {verificar && pendentes.length > 0 && (
            <div className="note warn stack" style={{ border: '1.5px solid var(--fire-mid)' }}>
              <b>Antes de finalizar, faltou preencher {pendentes.length} {pendentes.length === 1 ? 'bloco' : 'blocos'}.</b>
              {pendentes.map((i) => (
                <div key={i} className="stack" style={{ gap: 8, paddingTop: 10, borderTop: '1px solid var(--fire-line)' }}>
                  <span>Faltou o bloco <b>{blocos[i].bloco}</b>. Você conversou sobre isso com o jovem?</span>
                  <div className="grid2" style={{ gridTemplateColumns: 'repeat(2,minmax(0,1fr))' }}>
                    <button className="btn sm" onClick={() => { setIdx(i); ir('leitura'); setVerificar(false); }}>Conversei, vou completar</button>
                    <button className="btn sm danger" onClick={() => setBloco(i, { conversado: false })}>Não conversei</button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {blocos.some((b) => !temTexto(b) && b.conversado === false) && (
            <div className="note warn small">Os assuntos não conversados viram alerta no próximo atendimento e aparecem para o Frei Douglas e o Frei Alex.</div>
          )}
          {livre && alertasAbertos.length > 0 && (
            <label className="check card"><input type="checkbox" checked={pendentesTratados} onChange={(e) => setPendentesTratados(e.target.checked)} />Conversamos neste encontro sobre os assuntos pendentes: {[...new Set(alertasAbertos.map((a) => a.bloco))].join(', ')}</label>
          )}
          {obs.length > 0 && (
            <label className="check card"><input type="checkbox" checked={obsTratada} onChange={(e) => setObsTratada(e.target.checked)} />A observação do Frei Douglas foi tratada neste atendimento</label>
          )}
          {erro && <div className="note warn" role="alert">{erro}</div>}
          <button className="btn primary block" style={{ minHeight: 52 }} onClick={finalizar} disabled={salvando}>{salvando ? 'Salvando…' : 'Finalizar ficha'}</button>
          <button className="linkbtn" onClick={voltar}>{rotuloVoltar}</button>
        </div>
      )}
    </div>
  );
}
