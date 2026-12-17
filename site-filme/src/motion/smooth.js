// Lenis on GSAP's clock. No Lenis with reduced motion.
// Lenis also drives touch (syncTouch): the finger drags the page along, and the guide (guide.js) puts a ceiling on the momentum
// after release, as it does with the wheel: with native scroll, one flick on mobile would pass several screens of film.
import gsap from 'gsap';
import Lenis from 'lenis';
import { REDUCED } from './ease.js';

export function createScroll() {
  if (REDUCED) return null;
  const lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1, smoothWheel: true, syncTouch: true, syncTouchLerp: 0.075 });
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  return lenis;
}
