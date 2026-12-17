// Scrolling: hover rests while the page scrolls and only comes back when the mouse moves. With the cursor still in the middle of the
// screen, the scroll passes cards and buttons under it, and the hover would light up by itself. The .is-scrolling class goes on
// <html> with the first scroll event (Lenis also fires the native scroll) and leaves on the first mouse
// move after the scroll stops; the CSS only applies hover without it. Click, focus and touch still work.
const html = document.documentElement;
const subs = new Set();
let on = false, still = true, timer = 0, px = NaN, py = NaN;

function set(v) {
  if (v === on) return;
  on = v;
  html.classList.toggle('is-scrolling', v);
  subs.forEach((f) => f(v));
}

addEventListener('scroll', () => {
  set(true);
  still = false;
  clearTimeout(timer);
  timer = setTimeout(() => { still = true; }, 160);
}, { passive: true });

// the mouse really moved: the position on screen changed (Safari leaves movementX/Y at zero outside pointer lock)
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  const moved = e.clientX !== px || e.clientY !== py;
  px = e.clientX; py = e.clientY;
  if (on && still && moved) set(false);
}, { passive: true });

export const scrolling = {
  get on() { return on; },
  /** f(true) when the scroll starts, f(false) when the mouse moves again after it */
  sub(f) { subs.add(f); },
};
