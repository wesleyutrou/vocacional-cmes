// Entrada: céu acende, cordilheira e colina sobem em profundidades diferentes, o título da abertura sobe linha a linha.
// O título do hero (o processo) fica escondido e entra quando o hero chega na tela (heroEntra).
import { gsap } from 'gsap';

const HERO_LINHAS = '.hero__title .ln__in';
const HERO_FADE = ['.hero__eyebrow', '.hero__foot', '.hero__scroll:not(.abertura__scroll)'];
export function heroEntra() {
  const tl = gsap.timeline();
  tl.to(HERO_LINHAS, { yPercent: 0, duration: 1.3, ease: 'expo.out', stagger: 0.09 }, 0)
    .add(() => document.querySelector('.hero__title').classList.add('is-open'), 1.05)
    .to(HERO_FADE, { opacity: 1, y: 0, duration: 1, ease: 'expo.out', stagger: 0.08 }, 0.2);
  return tl;
}

export function intro({ world, reduced = false }) {
  const root = document.documentElement;
  const lines = document.querySelectorAll('.abertura__title .ln__in');
  const fade = ['.nav', '.abertura__eyebrow', '.abertura__foot', '.abertura__scroll'];
  root.classList.remove('is-loading');
  if (reduced) { document.querySelector('.hero__title').classList.add('is-open'); return gsap.timeline(); }
  gsap.set(HERO_LINHAS, { yPercent: 108 });
  gsap.set(HERO_FADE, { opacity: 0.001, y: 12 });
  const vh = window.innerHeight;
  const w = world.intro;
  w.sky = vh * 0.06; w.ridge = vh * 0.12; w.strip = vh * 0.22;
  gsap.set(lines, { yPercent: 108 });
  gsap.set(fade, { opacity: 0.001, y: 12 }); // quase zero: continua rasterizado (zero faria o 1º quadro visível pesar)
  const tl = gsap.timeline();
  tl.fromTo('.world__sky', { opacity: 0.001 }, { opacity: 1, duration: 1.2, ease: 'power2.out' }, 0)
    .to(w, { sky: 0, duration: 2.4, ease: 'expo.out' }, 0)
    .fromTo('.world__ridges', { opacity: 0.001 }, { opacity: 1, duration: 1.1, ease: 'power2.out' }, 0.12)
    .to(w, { ridge: 0, duration: 2.2, ease: 'expo.out' }, 0.12)
    .fromTo(['.world__strip', '.world__decor'], { opacity: 0.001 }, { opacity: 1, duration: 0.9, ease: 'power2.out' }, 0.26)
    .to(w, { strip: 0, duration: 2.0, ease: 'expo.out' }, 0.26)
    .to(lines, { yPercent: 0, duration: 1.3, ease: 'expo.out', stagger: 0.09 }, 0.45)
    .to(fade, { opacity: 1, y: 0, duration: 1, ease: 'expo.out', stagger: 0.08 }, 1.0);
  return tl;
}
