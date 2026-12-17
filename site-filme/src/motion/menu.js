// The mobile menu: the nav button opens the index of the rooms over the faded film. The nav bar stays on
// top of it (the brand, the shop and "Close"); the rest of the page goes inert and still. Tapping a room closes the menu before
// the film's director takes you there (this click runs on the menu itself, before its own, which is on the document).
import gsap from 'gsap';
import { REDUCED } from './ease.js';

const MOBILE = matchMedia('(max-width: 1023px), (max-aspect-ratio: 4/5)');

export function createMenu({ lenis }) {
  const menu = document.getElementById('menu');
  const button = document.querySelector('.nav__menu');
  if (!menu || !button) return;
  const nav = document.querySelector('.nav');
  const label = button.querySelector('.nav__menu-label');
  const parts = [...menu.querySelectorAll('.menu__list li, .menu__actions, .menu__contact')];
  let isOpen = false;

  // the page behind: inert (screen readers and Tab don't reach it) and not scrolling
  function pin(isOn) {
    for (const el of document.body.children) if (el !== menu && el !== nav && el.tagName !== 'SCRIPT') el.inert = isOn;
    if (lenis) (isOn ? lenis.stop() : lenis.start());
    else document.documentElement.style.overflow = isOn ? 'hidden' : '';
  }

  function open() {
    if (isOpen) return;
    isOpen = true;
    menu.hidden = false;
    menu.scrollTop = 0;
    button.setAttribute('aria-expanded', 'true');
    label.textContent = 'Fechar';
    pin(true);
    if (REDUCED) gsap.set([menu, ...parts], { opacity: 1, y: 0 });
    else {
      gsap.fromTo(menu, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: 'uv-out', overwrite: true });
      gsap.fromTo(parts, { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.7, ease: 'uv-out', stagger: 0.035, delay: 0.04, overwrite: true });
    }
    menu.querySelector('.menu__item')?.focus({ preventScroll: true });
  }

  // focus: false when the menu closes because the person picked a destination (focus goes with them)
  function close({ focus = true } = {}) {
    if (!isOpen) return;
    isOpen = false;
    button.setAttribute('aria-expanded', 'false');
    label.textContent = 'Menu';
    pin(false);
    if (focus) button.focus({ preventScroll: true });
    if (REDUCED) { menu.hidden = true; return; }
    gsap.to(parts, { opacity: 0, y: -8, duration: 0.2, ease: 'uv-in', overwrite: true });
    gsap.to(menu, { opacity: 0, duration: 0.3, delay: 0.05, ease: 'uv-in', overwrite: true, onComplete: () => { if (!isOpen) menu.hidden = true; } });
  }

  button.addEventListener('click', () => (isOpen ? close() : open()));
  // a room or an action: the menu closes and releases the page before the film scrolls there
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) close({ focus: false }); });
  // the shop (from the nav) opens over everything: the menu goes first, so the shop gives the whole page back when it closes

  document.addEventListener('keydown', (e) => {
    if (!isOpen) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key !== 'Tab') return;
    // Tab cycles between the nav bar and the menu
    const focusables = [...nav.querySelectorAll('a[href], button'), ...menu.querySelectorAll('a[href]')]
      .filter((el) => el.getClientRects().length);
    const i = focusables.indexOf(document.activeElement);
    if (i < 0) { e.preventDefault(); focusables[0].focus(); }
    else if (e.shiftKey && i === 0) { e.preventDefault(); focusables[focusables.length - 1].focus(); }
    else if (!e.shiftKey && i === focusables.length - 1) { e.preventDefault(); focusables[0].focus(); }
  });

  // the screen grew to desktop with the menu open (device turned, wide window): it closes
  MOBILE.addEventListener('change', () => { if (!MOBILE.matches) close({ focus: false }); });
}
