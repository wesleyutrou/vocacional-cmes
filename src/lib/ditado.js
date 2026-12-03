import { useEffect, useRef, useState } from 'react';

// Voz para texto pelo próprio navegador (Chrome no Android, Safari no iPhone).
// Não grava áudio: o que o frei fala vira texto na hora.
export function useDitado(aoReceber) {
  const Rec = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
  const ref = useRef(null);
  const cb = useRef(aoReceber);
  cb.current = aoReceber;
  const [ouvindo, setOuvindo] = useState(false);
  const [parcial, setParcial] = useState('');

  useEffect(() => () => ref.current?.abort?.(), []);

  function iniciar() {
    if (!Rec) return false;
    const r = new Rec();
    r.lang = 'pt-BR';
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let fim = '', meio = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) fim += t; else meio += t;
      }
      if (fim) cb.current(fim.trim());
      setParcial(meio);
    };
    r.onend = () => { setOuvindo(false); setParcial(''); };
    r.onerror = () => { setOuvindo(false); setParcial(''); };
    ref.current = r;
    try { r.start(); setOuvindo(true); return true; } catch { return false; }
  }
  function parar() { ref.current?.stop(); }
  return { suportado: Boolean(Rec), ouvindo, parcial, iniciar, parar };
}
