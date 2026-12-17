// Enquadrar o rosto: a foto aparece num círculo grande; arrastando, o jovem centraliza o rosto, e a barra aproxima.
// O recorte (quadrado, 640 px) é feito só na hora de usar a foto (recortarRosto), a partir da original reduzida.
import { useEffect, useRef, useState } from 'react';

const TAM = 220; // diâmetro do círculo, em px de tela

function limites(w, h, z) {
  const s = (TAM / Math.min(w, h)) * z;
  return { s, mx: Math.max(0, (w * s - TAM) / 2), my: Math.max(0, (h * s - TAM) / 2) };
}
const preso = (v, m) => Math.max(-m, Math.min(m, v));

export function recortarRosto(src, enq = { x: 0, y: 0, z: 1 }, lado = 640) {
  return new Promise((ok, falha) => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth, h = img.naturalHeight;
      const { s } = limites(w, h, enq.z);
      const tam = TAM / s;
      const cx = w / 2 - enq.x / s, cy = h / 2 - enq.y / s;
      const c = document.createElement('canvas');
      c.width = c.height = lado;
      c.getContext('2d').drawImage(img, cx - tam / 2, cy - tam / 2, tam, tam, 0, 0, lado, lado);
      ok(c.toDataURL('image/jpeg', 0.88));
    };
    img.onerror = () => falha(new Error('imagem'));
    img.src = src;
  });
}

export default function FotoRosto({ src, enq, onChange }) {
  const [nat, setNat] = useState(null);
  const arrasto = useRef(null);
  useEffect(() => {
    const img = new Image();
    img.onload = () => setNat({ w: img.naturalWidth, h: img.naturalHeight });
    img.src = src;
  }, [src]);
  if (!nat) return <div className="fx-rosto" aria-hidden="true" />;
  const { s, mx, my } = limites(nat.w, nat.h, enq.z);
  const x = preso(enq.x, mx), y = preso(enq.y, my);
  const muda = (p) => {
    const z = p.z ?? enq.z;
    const l = limites(nat.w, nat.h, z);
    onChange({ z, x: preso(p.x ?? enq.x, l.mx), y: preso(p.y ?? enq.y, l.my) });
  };
  return (
    <div className="fx-rosto-caixa">
      <div
        className="fx-rosto"
        role="img"
        aria-label="Sua foto, enquadrada no círculo"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); arrasto.current = { px: e.clientX, py: e.clientY, x, y }; }}
        onPointerMove={(e) => { const a = arrasto.current; if (a) muda({ x: a.x + e.clientX - a.px, y: a.y + e.clientY - a.py }); }}
        onPointerUp={() => { arrasto.current = null; }}
        onPointerCancel={() => { arrasto.current = null; }}
      >
        <img src={src} alt="" draggable={false}
          style={{ width: nat.w * s, height: nat.h * s, left: TAM / 2 - (nat.w * s) / 2 + x, top: TAM / 2 - (nat.h * s) / 2 + y }} />
      </div>
      <label className="fx-zoom">
        <span>Aproximar</span>
        <input type="range" min="1" max="3" step="0.01" value={enq.z} onChange={(e) => muda({ z: Number(e.target.value) })} />
      </label>
      <p className="fx-ajuda">Arraste a foto para deixar o rosto no centro do círculo.</p>
    </div>
  );
}
