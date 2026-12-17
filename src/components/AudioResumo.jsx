// Áudio-resumo do frei, gravado DEPOIS do atendimento (nunca a conversa com o jovem).
// Grava pelo microfone do celular ou recebe um áudio já gravado, manda para a Edge Function
// "groq" (Whisper + organização nos 9 blocos) e devolve o texto para o frei revisar.
// O áudio não é guardado em lugar nenhum.
import { useEffect, useRef, useState } from 'react';
import { BLOCOS, ROTEIRO_LIVRE } from '../lib/config.js';
import { resumirAudio } from '../lib/groq.js';

const MAX_SEG = 15 * 60;
const mm = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const tipoGravacao = () => ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find((t) => window.MediaRecorder?.isTypeSupported?.(t)) || '';

export default function AudioResumo({ onPronto, onCancelar, faltam = null, livre = false }) {
  const extra = Array.isArray(faltam); // áudio para completar uma ficha que já tem texto
  const [ok, setOk] = useState(extra);
  const [fase, setFase] = useState('inicio'); // inicio | gravando | gravado | enviando
  const [audio, setAudio] = useState(null); // { blob, nome, url }
  const [seg, setSeg] = useState(0);
  const [erro, setErro] = useState('');
  const rec = useRef(null);
  const relogio = useRef(null);
  const trava = useRef(null);
  const enviarAoParar = useRef(false);
  const [espera, setEspera] = useState(0);

  useEffect(() => () => { enviarAoParar.current = false; clearInterval(relogio.current); soltarTela(); rec.current?.state === 'recording' && rec.current.stop(); rec.current?.stream?.getTracks().forEach((t) => t.stop()); }, []);
  useEffect(() => {
    if (fase !== 'enviando') return undefined;
    setEspera(0);
    const t = setInterval(() => setEspera((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [fase]);
  useEffect(() => () => { if (audio?.url) URL.revokeObjectURL(audio.url); }, [audio]);

  async function gravar() {
    setErro('');
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return setErro('Este navegador não grava áudio. Grave no app de gravador do celular e use “Enviar um áudio”.');
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { return setErro('O microfone não foi liberado. Permita o microfone para este site ou envie um áudio já gravado.'); }
    const tipo = tipoGravacao();
    const r = new MediaRecorder(stream, tipo ? { mimeType: tipo } : undefined);
    const partes = [];
    r.ondataavailable = (e) => e.data.size && partes.push(e.data);
    r.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      clearInterval(relogio.current);
      soltarTela();
      const mime = r.mimeType || tipo || 'audio/webm';
      const blob = new Blob(partes, { type: mime });
      const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm';
      const novo = { blob, nome: `resumo.${ext}`, url: URL.createObjectURL(blob) };
      setAudio(novo);
      if (blob.size < 2000) {
        setFase('gravado');
        return setErro('A gravação veio vazia. Isso acontece quando a tela do celular apaga ou outro app usa o microfone. Grave de novo com a tela acesa, ou use o gravador do celular e “Enviar um áudio”.');
      }
      if (enviarAoParar.current) enviar(novo); else setFase('gravado');
    };
    // se o sistema cortar o microfone (tela apagada, ligação), encerra e aproveita o que foi gravado
    stream.getAudioTracks().forEach((t) => { t.onended = () => r.state === 'recording' && r.stop(); });
    rec.current = r;
    enviarAoParar.current = true;
    r.start(); // sem fatias: o arquivo sai inteiro e legível também no iPhone
    manterTela();
    setSeg(0); setFase('gravando');
    relogio.current = setInterval(() => setSeg((s) => { if (s + 1 >= MAX_SEG) r.state === 'recording' && r.stop(); return s + 1; }), 1000);
  }

  function parar() { if (rec.current?.state === 'recording') rec.current.stop(); }

  // pede para a tela não apagar enquanto grava (onde o navegador permite)
  async function manterTela() { try { trava.current = await navigator.wakeLock?.request('screen'); } catch { /* sem suporte */ } }
  function soltarTela() { try { trava.current?.release(); } catch { /* já solta */ } trava.current = null; }

  function escolher(e) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > 25 * 1024 * 1024) return setErro('Áudio grande demais (máximo 25 MB, uns 20 minutos).');
    setErro('');
    setAudio({ blob: f, nome: f.name, url: URL.createObjectURL(f) });
    setFase('gravado');
  }

  async function enviar(a = audio) {
    if (!a) return;
    setFase('enviando'); setErro('');
    try {
      const limite = new Promise((_, nao) => setTimeout(() => nao(new Error('O servidor demorou demais para responder (mais de 2 minutos). Seu áudio continua aqui: tente de novo ou baixe o áudio para não perder.')), 120000));
      const r = await Promise.race([resumirAudio(a.blob, a.nome, livre ? 'livre' : 'blocos'), limite]);
      if (!r || (!r.transcricao && !(r.blocos || []).some((b) => b.texto))) throw new Error('O servidor respondeu, mas sem texto. Tente de novo; se repetir, avise a secretaria (Integrações → Testar).');
      onPronto(r);
    } catch (e) { setErro(e.message); setFase('gravado'); }
  }

  return (
    <div className="ar stack">
      <div className="ar-capa">
        <span className="ar-sobre">{extra ? 'Completar a ficha' : 'Depois do atendimento'}</span>
        <h2>{extra ? 'Mais um áudio' : livre ? 'Seu resumo do encontro' : 'Seu áudio-resumo'}</h2>
        {livre ? (
          <>
            <p>{extra ? 'Fale o que quiser acrescentar. O texto novo entra no fim do resumo, nada é apagado.' : 'Conte com calma como foi o encontro. O texto chega escrito como um resumo só e você revisa antes de salvar. Pode falar de:'}</p>
            {!extra && <ul className="ar-blocos ar-roteiro" aria-label="Do que falar">{ROTEIRO_LIVRE.map((r) => <li key={r}><span>•</span>{r}</li>)}</ul>}
          </>
        ) : (
          <>
            <p>{extra
              ? (faltam.length ? 'Fale só do que faltou. O texto novo é somado ao que já está na ficha, nada é apagado. Os blocos em destaque ainda estão em branco.' : 'Todos os blocos já têm texto. O que você falar agora é somado ao fim de cada bloco.')
              : 'Fale com calma o que ficou de cada bloco, como faria na folha. O texto chega escrito nos 9 blocos e você revisa tudo antes de salvar.'}</p>
            <ol className="ar-blocos" aria-label="Os 9 blocos">{BLOCOS.map((b, i) => <li key={b.nome} className={extra && !faltam.includes(b.nome) ? 'ar-feito' : undefined}><span>{extra && !faltam.includes(b.nome) ? '✓' : i + 1}</span>{b.nome}</li>)}</ol>
          </>
        )}
      </div>

      <label className="check card ar-regra">
        <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} disabled={fase !== 'inicio'} />
        <span><b>O jovem já saiu e este é só o meu resumo.</b><br /><span className="small muted">Nunca grave a conversa com o vocacionado.</span></span>
      </label>

      {fase === 'inicio' && (
        <div className="stack" style={{ gap: 10 }}>
          <button className="btn primary block ar-gravar" onClick={gravar} disabled={!ok}><span className="ar-ponto" aria-hidden="true" />Gravar meu áudio-resumo{extra ? ' (o que faltou)' : ''}</button>
          <label className={'btn block' + (ok ? '' : ' ar-off')} aria-disabled={!ok}>
            <input type="file" accept="audio/*" onChange={escolher} disabled={!ok} style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }} />
            Enviar um áudio já gravado
          </label>
        </div>
      )}

      {fase === 'gravando' && (
        <div className="card stack ar-gravando" role="status">
          <div className="row" style={{ justifyContent: 'center', gap: 12 }}>
            <span className="ar-ponto ar-ponto--vivo" aria-hidden="true" />
            <b style={{ fontSize: 28, fontVariantNumeric: 'tabular-nums' }}>{mm(seg)}</b>
          </div>
          <p className="small muted" style={{ textAlign: 'center' }}>{livre ? 'Gravando. Fale do jeito que vier.' : 'Gravando. Pode falar bloco por bloco.'}</p>
          <button className="btn danger block" onClick={parar}>Parar e transcrever</button>
          <p className="small muted" style={{ textAlign: 'center' }}>Deixe a tela acesa enquanto fala.</p>
        </div>
      )}

      {erro && <div className="note warn" role="alert">{erro}</div>}
      {(fase === 'gravado' || fase === 'enviando') && audio && (
        <div className="card stack">
          <b>{fase === 'enviando' ? 'Seu áudio' : 'Ouça antes de mandar, se quiser'}</b>
          <audio controls src={audio.url} style={{ width: '100%' }} />
          <button className="btn primary block" onClick={() => enviar()} disabled={fase === 'enviando'}>{fase === 'enviando' ? `Transcrevendo e organizando… ${mm(espera)}` : erro ? 'Tentar de novo' : (livre ? 'Transcrever e escrever o resumo' : 'Transcrever e preencher a ficha')}</button>
          {fase === 'enviando' && <p className="small muted">Costuma levar menos de 30 segundos. Não feche esta tela nem bloqueie o celular.</p>}
          {fase === 'gravado' && erro && <a className="btn block" href={audio.url} download={audio.nome}>Baixar o áudio (para não perder)</a>}
          {fase === 'gravado' && <button className="linkbtn" onClick={() => { setAudio(null); setFase('inicio'); }}>Descartar e gravar de novo</button>}
        </div>
      )}

      <p className="small muted">O áudio não fica guardado no sistema: só o texto que você aprovar.</p>
      {fase !== 'enviando' && <button className="linkbtn" onClick={onCancelar}>{extra ? 'Voltar para a revisão' : 'Voltar e escolher outro jeito'}</button>}
    </div>
  );
}
