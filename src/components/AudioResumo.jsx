// Áudio-resumo do frei, gravado DEPOIS do atendimento (nunca a conversa com o jovem).
// Grava pelo microfone do celular ou recebe um áudio já gravado, manda para a Edge Function
// "groq" (Whisper + organização nos 9 blocos) e devolve o texto para o frei revisar.
// O áudio não é guardado em lugar nenhum.
import { useEffect, useRef, useState } from 'react';
import { BLOCOS } from '../lib/config.js';
import { resumirAudio } from '../lib/groq.js';

const MAX_SEG = 15 * 60;
const mm = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const tipoGravacao = () => ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find((t) => window.MediaRecorder?.isTypeSupported?.(t)) || '';

export default function AudioResumo({ onPronto, onCancelar }) {
  const [ok, setOk] = useState(false);
  const [fase, setFase] = useState('inicio'); // inicio | gravando | gravado | enviando
  const [audio, setAudio] = useState(null); // { blob, nome, url }
  const [seg, setSeg] = useState(0);
  const [erro, setErro] = useState('');
  const rec = useRef(null);
  const relogio = useRef(null);

  useEffect(() => () => { clearInterval(relogio.current); rec.current?.stream?.getTracks().forEach((t) => t.stop()); }, []);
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
      const mime = r.mimeType || tipo || 'audio/webm';
      const blob = new Blob(partes, { type: mime });
      const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm';
      setAudio({ blob, nome: `resumo.${ext}`, url: URL.createObjectURL(blob) });
      setFase('gravado');
    };
    rec.current = r;
    r.start(1000);
    setSeg(0); setFase('gravando');
    relogio.current = setInterval(() => setSeg((s) => { if (s + 1 >= MAX_SEG) r.state === 'recording' && r.stop(); return s + 1; }), 1000);
  }

  function parar() { if (rec.current?.state === 'recording') rec.current.stop(); }

  function escolher(e) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (f.size > 25 * 1024 * 1024) return setErro('Áudio grande demais (máximo 25 MB, uns 20 minutos).');
    setErro('');
    setAudio({ blob: f, nome: f.name, url: URL.createObjectURL(f) });
    setFase('gravado');
  }

  async function enviar() {
    setFase('enviando'); setErro('');
    try {
      const r = await resumirAudio(audio.blob, audio.nome);
      onPronto(r);
    } catch (e) { setErro(e.message); setFase('gravado'); }
  }

  return (
    <div className="ar stack">
      <div className="ar-capa">
        <span className="ar-sobre">Depois do atendimento</span>
        <h2>Seu áudio-resumo</h2>
        <p>Fale com calma o que ficou de cada bloco, como faria na folha. O texto chega escrito nos 9 blocos e você revisa tudo antes de salvar.</p>
        <ol className="ar-blocos" aria-label="Os 9 blocos">{BLOCOS.map((b, i) => <li key={b.nome}><span>{i + 1}</span>{b.nome}</li>)}</ol>
      </div>

      <label className="check card ar-regra">
        <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} disabled={fase !== 'inicio'} />
        <span><b>O jovem já saiu e este é só o meu resumo.</b><br /><span className="small muted">Nunca grave a conversa com o vocacionado.</span></span>
      </label>

      {fase === 'inicio' && (
        <div className="stack" style={{ gap: 10 }}>
          <button className="btn primary block ar-gravar" onClick={gravar} disabled={!ok}><span className="ar-ponto" aria-hidden="true" />Gravar meu áudio-resumo</button>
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
          <p className="small muted" style={{ textAlign: 'center' }}>Gravando. Pode falar bloco por bloco.</p>
          <button className="btn danger block" onClick={parar}>Parar a gravação</button>
        </div>
      )}

      {(fase === 'gravado' || fase === 'enviando') && audio && (
        <div className="card stack">
          <b>Ouça antes de mandar, se quiser</b>
          <audio controls src={audio.url} style={{ width: '100%' }} />
          <button className="btn primary block" onClick={enviar} disabled={fase === 'enviando'}>{fase === 'enviando' ? 'Transcrevendo e organizando…' : 'Transcrever e preencher a ficha'}</button>
          {fase === 'enviando' && <p className="small muted">Leva alguns segundos. Não feche esta tela.</p>}
          {fase === 'gravado' && <button className="linkbtn" onClick={() => { setAudio(null); setFase('inicio'); }}>Descartar e gravar de novo</button>}
        </div>
      )}

      {erro && <div className="note warn" role="alert">{erro}</div>}
      <p className="small muted">O áudio não fica guardado no sistema: só o texto que você aprovar.</p>
      {fase !== 'enviando' && <button className="linkbtn" onClick={onCancelar}>Voltar e escolher outro jeito</button>}
    </div>
  );
}
