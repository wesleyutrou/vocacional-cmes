// The film's director. The film runs on rails: each rail is a tall track with a stage pinned to the screen (sticky), and
// between two rails the page can have regular sections. On each rail, the scroll position, in screens, picks the
// chapter (one clip each) and the frame, and the canvas only redraws when the frame changes. The scroll already arrives braked by the
// guide (speed ceiling on the wheel); a link far away cuts through a dark veil instead of running the film fast.
// The texts come in and leave by milestone, on a timer, never tied to the scroll: whoever stops in the middle of a passage sees the whole text
// or none.
// On touch, the film still chases the scroll at most VEL screens per second (the finger can drag faster than
// the frames decode), and the texts follow the film, not the scroll: a scene's phrase never comes in before the image.
// The scroll already arrives held back by the guide (a ceiling on touch momentum). Successive flicks leave the film behind: it
// speeds up to twice and catches up, passing through every frame. The cut through the veil stays only for a huge delay (scroll
// bar, keyboard), so it never skips parts of the film on the finger.
// Mobile portrait: the same chapters cropped in the middle at 9:16 (public/film/portrait, 608 × 1080).
import gsap from 'gsap';
import { chapter, releaseFrames } from './frames.js';
import { clamp, REDUCED } from './ease.js';

// each chapter is a clip; screens = how much scroll it takes (the motion curve keeps the pace constant).
// seam: the clip starts on the previous one's last frame (the same keyframe); the two blend in a short band to
// hide the difference in sharpness between the two generations. Without seam, a hard cut.
// Each clip has 121 frames: with ~2.5 screens per clip and the guide's ~1.8 screens/s ceiling, the film runs close to its
// 24 fps on a normal scroll. More screens per clip spread out the frame changes and the film seems to stutter.
const CHAPTERS = [
  { track: 0, base: 'c1', screens: 2.4 }, // a capela: a câmera passa entre os jovens e entra no quadro
  { track: 0, base: 'c2', screens: 2.4, seam: true }, // o primeiro passo: ele olha a capela e começa a subir a trilha
  { track: 0, base: 'c3', screens: 4.2, seam: true }, // a oliveira: ele passa atrás do tronco e sai na horta do aspirantado
  { track: 0, base: 'c4', screens: 4.2, seam: true }, // a porta: ele entra no escuro da casa e a vela revela o quarto do postulantado
  // c5 e c6 nasceram das pinturas k5 e k6 (receitas/transicao.py): cortina de luz, dissolve longo e Ken Burns. Quando os
  // vídeos de verdade chegarem, basta trocar filme/c5.mp4 e filme/c6.mp4 e rodar npm run frames: nada muda aqui.
  { track: 0, base: 'c5', screens: 3, seam: true }, // a vela do postulantado vira luz e se abre no claustro do noviciado
  { track: 0, base: 'c6', screens: 3, seam: true }, // o noviço caminha para a luz; a névoa se abre no alto do monte, já frei
  { track: 1, base: 'c1', screens: 2.4, reverse: true }, // o c1 tocado de trás para a frente: do quadro de volta à capela, para o convite
];
// screens still on the last frame of each rail before what comes next (the final gallery, before the footer). The engine
// takes more than one rail, with page sections between them; Uvra uses just one, so the film runs without interruption.
// trilho 1: o quarto do postulantado parado no fim do c4; trilho 2: o convite final
const STOP = [1.2, 0.5]; // trilho 2: o final virou seção clara depois do filme (index.html, .final)
const BLEND = 0.15; // screens of blending at a seam
const JUMP = 1.5; // a link farther than this (in screens) cuts through the veil
const HERO_EXIT = 0.03; // screens: the hero texts leave with the first gesture
const VEL = 5; // touch: screens per second the film moves behind the scroll (up to twice, when it falls behind)
const CUT = 6; // touch: screens of delay from which the film cuts through the veil to the scroll

// the upright screen uses the cropped frames; the switch happens when the device turns
const PORTRAIT = matchMedia('(max-aspect-ratio: 4/5)');
const TOUCH = matchMedia('(hover: none) and (pointer: coarse)').matches;
const folder = (c) => (PORTRAIT.matches ? `film/portrait/${c.base}` : `film/${c.base}`);
// on mobile, the window of decoded frames is smaller (iPhone memory)
const options = () => (PORTRAIT.matches || TOUCH ? { window: 10, leftover: 16 } : {});

export function createFilm({ lenis }) {
  const veil = document.querySelector('.veil');
  const heroParts = [...document.querySelectorAll('.caption--hero, .hero__text, .hero__title')];

  // ---- rails: each one with its own screen, its own canvas and its own chapters (start/end in screens, within the rail)
  const rails = [...document.querySelectorAll('.track')].map((el, k) => {
    const canvas = el.querySelector('.stage__film');
    return {
      k, el, screen: el.querySelector('.screen'), shadow: el.querySelector('.shadow'), canvas,
      ctx: canvas.getContext('2d', { alpha: false }), caps: [], total: 0, top: 0,
      key: '', shown: { c: null, f: 0 }, yBefore: NaN, stoppedSince: 0,
      y: 0, cutting: false, // y: where the film is (on touch, behind the scroll; otherwise, equal to it)
    };
  });
  const caps = CHAPTERS.map((c, n) => {
    const t = rails[c.track];
    const o = { ...c, n, t, start: t.total, end: t.total + c.screens, cap: chapter(folder(c), options()) };
    t.total += c.screens;
    t.caps.push(o);
    return o;
  });
  for (const t of rails) t.el.style.setProperty('--screens', t.total + STOP[t.k]);

  let screenHeight = rails[0].screen.offsetHeight;
  const scroll = () => (lenis ? lenis.scroll : scrollY);
  const local = (t) => (scroll() - t.top) / screenHeight; // scroll position within the rail, in screens

  // the texts' windows (data-cap, data-from, data-to as a fraction of the chapter; "end" = to the end of the rail). data-landing
  // (optional, fraction of the chapter): where a link to the scene stops, when right after the text comes in the clip is still
  // blurred
  const scenes = [...document.querySelectorAll('[data-cap]')].map((el) => {
    const c = caps[Number(el.dataset.cap) - 1];
    const from = c.start + Number(el.dataset.from) * c.screens;
    const to = el.dataset.to ?? el.dataset.until;
    const until = to === 'end' ? Infinity : c.start + Number(to) * c.screens;
    const landing = el.dataset.landing ? c.start + Number(el.dataset.landing) * c.screens : from + 0.12;
    return { el, t: c.t, from, until, landing, on: false };
  });

  // destination of each internal link, in page px: a film scene right after its text comes in (or at its landing);
  // a regular section, its top. Measured on the spot (the page changes height with the screen).
  // inicio: a abertura, acima do filme (o topo da página); top: o quadro, onde o filme começa
  const targets = { inicio: () => 0, top: () => rails[0].top };
  for (const s of scenes) {
    const id = s.el.id || s.el.closest('[id]')?.id;
    if (id && !(id in targets)) targets[id] = () => s.t.top + s.landing * screenHeight;
  }
  // page sections between rails (if any): their top
  for (const el of document.querySelectorAll('main > section[id]')) targets[el.id] = () => el.offsetTop;
  // the desktop index and the mobile menu's light up together
  const index = [...document.querySelectorAll('.index__item, .menu__item')].map((a) => ({ a, id: a.getAttribute('href').slice(1) }));
  const ids = [...new Set(index.map((it) => it.id))];

  // ---- measurements: screen height, top of each rail and the canvas the size of the photo's box (never bigger than the
  // frame itself). The screen has mobile's large height (100lvh): Safari's bar disappears and comes back without changing anything here
  function measure() {
    screenHeight = rails[0].screen.offsetHeight;
    for (const t of rails) {
      t.top = t.el.offsetTop;
      const { canvas } = t;
      const cw = canvas.clientWidth, ch = canvas.clientHeight;
      if (!cw || !ch) continue;
      const width = t.caps[0].cap.width || (PORTRAIT.matches ? 608 : 1440);
      const scale = Math.max(1, Math.min(devicePixelRatio || 1, 2, width / cw));
      const w = Math.round(cw * scale), h = Math.round(ch * scale);
      if (w === canvas.width && h === canvas.height) continue;
      canvas.width = w;
      canvas.height = h;
      t.key = '';
    }
  }

  function cobre(t, img, alpha) {
    const { width: cw, height: ch } = t.canvas;
    const s = Math.max(cw / img.width, ch / img.height);
    const w = img.width * s, h = img.height * s;
    t.ctx.globalAlpha = alpha;
    t.ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
    t.ctx.globalAlpha = 1;
  }

  // draws position f (fractional) of chapter c: the lower frame and, on top, the next one in proportion to the
  // fraction (the passage between two frames becomes a blend, not a step); at a seam, the 1st frame of the next
  // chapter comes in on top. Without the exact frames decoded yet, it draws the nearest ready one.
  function draw(t, c, f, next, blend0) {
    const i0 = Math.floor(f);
    const fr = f - i0;
    const b0 = c.cap.exact(i0);
    const b1 = fr > 0.02 ? c.cap.exact(Math.min(i0 + 1, c.cap.total - 1)) : null;
    let k = i0, base = b0, up = null, mix = 0;
    if (b0 && b1) { up = b1; mix = Math.round(fr * 32) / 32; }
    else if (!b0 || fr > 0.02) {
      const m = c.cap.best(Math.round(f));
      if (!m) return;
      [k, base] = m;
    }
    const m2 = blend0 > 0 && next?.cap.total ? next.cap.best(0) : null;
    const blend = m2 ? Math.round(blend0 * 40) / 40 : 0;
    const fresh = `${c.n}:${k}:${mix}:${blend}`;
    if (fresh === t.key) return;
    cobre(t, base, 1);
    if (mix > 0) cobre(t, up, mix);
    if (blend > 0) cobre(t, m2[1], blend);
    t.key = fresh;
    // the canvas only shows after the first draw (before that, the hero photo is the same frame 0)
    if (!t.canvas.classList.contains('is-ready')) t.canvas.classList.add('is-ready');
  }

  function where(t, y) {
    // reverse: the chapter plays another clip's frames backwards (no files of its own)
    for (const c of t.caps) if (y < c.end) { const p = clamp((y - c.start) / c.screens); return [c, c.reverse ? 1 - p : p]; }
    const last = t.caps[t.caps.length - 1];
    return [last, last.reverse ? 0 : 1];
  }

  // ---- milestones: hero, scene texts and index switch state on a timer, only when they cross the boundary
  let heroOn = true;
  let section = null;
  // a subida (o indicador do caminho) e a luz: a parede clareia conforme o jovem sobe; a barra fica clara fora da abertura
  // e do rodapé (escuros)
  const subida = document.querySelector('.subida');
  const degraus = subida ? [...subida.querySelectorAll('li')] : [];
  const marcos = ['aspirantado', 'postulantado', 'noviciado', 'frei'].map((id) => scenes.find((s) => s.el.id === id)).filter(Boolean);
  const abertura = document.querySelector('.abertura');
  const rodape = document.querySelector('.footer');
  let degrau = -2, claro = null;
  function luz() {
    const r0 = rails[0];
    r0.screen.style.setProperty('--luz', clamp(r0.y / r0.total).toFixed(3));
    const y = scroll();
    const c = y > (abertura ? abertura.offsetHeight - 40 : 0) && y + 60 < (rodape ? rodape.offsetTop : Infinity);
    if (c !== claro) { claro = c; document.documentElement.classList.toggle('is-claro', c); }
    if (!subida) return;
    const visivel = r0.y > HERO_EXIT && r0.y < r0.total + 0.4;
    let k = visivel ? 0 : -1;
    if (visivel) for (const [n, m] of marcos.entries()) if (r0.y >= m.from) k = n + 1;
    if (k !== degrau) {
      degrau = k;
      subida.classList.toggle('is-on', k >= 0);
      degraus.forEach((li, n) => { li.classList.toggle('is-feito', n < k); li.classList.toggle('is-aqui', n === k); });
    }
  }

  function hero(isOn, immediate) {
    if (immediate || REDUCED) { gsap.set(heroParts, { autoAlpha: isOn ? 1 : 0, y: 0 }); return; }
    if (isOn) gsap.to(heroParts, { autoAlpha: 1, y: 0, duration: 0.9, ease: 'uv-out', stagger: 0.05, overwrite: true });
    else gsap.to(heroParts, { autoAlpha: 0, y: (k) => (k === 2 ? 28 : -10), duration: 0.4, ease: 'uv-in', stagger: 0.03, overwrite: true });
  }

  function scene(el, isOn, immediate) {
    const parts = el.children;
    if (immediate || REDUCED) {
      gsap.set(el, { autoAlpha: isOn ? 1 : 0 });
      gsap.set(parts, { autoAlpha: isOn ? 1 : 0, y: 0, filter: 'none' });
      return;
    }
    if (isOn) {
      gsap.set(el, { autoAlpha: 1 });
      gsap.fromTo(parts, { autoAlpha: 0, y: 18, filter: 'blur(8px)' },
        { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 1, ease: 'uv-out', stagger: 0.09, overwrite: true });
    } else {
      gsap.to(parts, { autoAlpha: 0, y: -8, filter: 'blur(6px)', duration: 0.35, ease: 'uv-in', overwrite: true,
        onComplete: () => gsap.set(el, { autoAlpha: 0 }) });
    }
  }

  function marks(immediate = false) {
    luz();
    const h = rails[0].y < HERO_EXIT;
    if (h !== heroOn) { heroOn = h; hero(h, immediate); }
    // outside the hero the smooth veil always stays: in the dark gallery it can't be seen, and inside the painting it holds the nav and the texts
    for (const t of rails) t.shadow.classList.toggle('is-on', t.k > 0 || !h);
    for (const s of scenes) {
      const v = s.t.y >= s.from && s.t.y < s.until;
      if (v !== s.on) {
        s.on = v;
        scene(s.el, v, immediate);
        // scene veil (data-veil): darkens the top or the bottom while it's on screen
        const veilScene = s.el.dataset.veil;
        if (veilScene && v) s.t.screen.dataset.veil = veilScene;
        else if (veilScene && s.t.screen.dataset.veil === veilScene) delete s.t.screen.dataset.veil;
      }
    }
    // the current section is the film's (on touch, it can be a little behind the scroll)
    const delay = (rails[0].y - local(rails[0])) * screenHeight;
    const now = scroll() + delay + 0.4 * screenHeight;
    let current = ids[0];
    for (const id of ids) if (targets[id] && targets[id]() <= now) current = id;
    if (current !== section) {
      section = current;
      for (const it of index) {
        const isOn = it.id === current;
        it.a.classList.toggle('is-current', isOn);
        if (isOn) it.a.setAttribute('aria-current', 'true'); else it.a.removeAttribute('aria-current');
      }
    }
  }

  // ---- touch: the film moves behind the scroll with a speed ceiling; far behind, it cuts through the veil
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  function advance(t, dt) {
    const y = local(t);
    if (!TOUCH || REDUCED || skipping) { t.y = y; return; }
    if (t.cutting) return;
    const d = y - t.y;
    if (Math.abs(d) > CUT) { cut(t); return; }
    // more than one screen behind (successive flicks), it speeds up to twice to catch up without skipping anything
    const speed = VEL * Math.min(2, 1 + Math.max(0, Math.abs(d) - 1) * 0.5);
    const step = (speed * Math.min(dt || 16, 50)) / 1000;
    t.y += clamp(d, -step, step);
  }
  function cut(t) {
    t.cutting = true;
    gsap.to(veil, {
      autoAlpha: 1, duration: 0.16, ease: 'uv-in', overwrite: true,
      onComplete: async () => {
        // the veil only opens when the momentum settles (up to 1.5 s): a strong flick becomes a single cut, not a blinking veil
        const home = performance.now();
        for (let before = local(t); performance.now() - home < 1500; ) {
          await wait(100);
          const now = local(t);
          if (Math.abs(now - before) < 0.12) break;
          before = now;
        }
        t.y = local(t);
        marks(true);
        const [c] = where(t, clamp(t.y, 0, t.total));
        await Promise.race([c.cap.load(), wait(500)]);
        await wait(110); // the frame window turns around the new point
        t.y = local(t); // the momentum moved a little during the wait
        marks(true);
        t.cutting = false;
        gsap.to(veil, { autoAlpha: 0, duration: 0.45, ease: 'uv-out', overwrite: true });
      },
    });
  }

  // ---- every frame, on each rail near the screen: chapter and frame from the film's position, loads what's near
  // (of the film and the scroll) and releases what's far. While moving, the frame shown follows the position (fractional, with
  // blending); when still, it settles on the nearest whole frame in ~0.1 s, so there's never a double image on screen.
  function tickRail(t, dt) {
    advance(t, dt);
    const yr = local(t);
    const yb = t.y;
    for (const c of t.caps) {
      const near = (y) => y > c.start - 1.5 && y < c.end + 1.5;
      if (near(yb) || near(yr)) c.cap.load();
      else if (c.cap.total && (yb < c.start - 3 || yb > c.end + 3)) c.cap.release();
    }
    if (yb < -1.05 || yb > t.total + STOP[t.k] + 1.05) return; // the rail's screen out of view
    const y = clamp(yb, 0, t.total);
    const [c, p] = where(t, y);
    if (!c.cap.total) return;
    const now = performance.now();
    if (!(Math.abs(yb - t.yBefore) < 0.0004)) t.stoppedSince = now;
    t.yBefore = yb;
    const target = c.cap.frame(p);
    let f = target;
    if (t.shown.c === c && now - t.stoppedSince > 120) {
      const whole = Math.round(target);
      f = t.shown.f + (whole - t.shown.f) * Math.min(1, (dt || 16) / 70);
      if (Math.abs(f - whole) < 0.02) f = whole;
    }
    t.shown = { c, f };
    c.cap.ask(Math.round(f));
    const next = t.caps[t.caps.indexOf(c) + 1];
    const blend = next?.seam ? clamp((y - (c.end - BLEND)) / BLEND) : 0;
    draw(t, c, f, next, blend);
    if (t.k === 0) t.canvas.classList.toggle('is-top', c.n === 0 && f < 0.002);
  }

  function tick(time, dt) {
    for (const t of rails) tickRail(t, dt);
    if (!skipping) marks();
  }

  // ---- internal links: near, it scrolls there; far, it cuts through the veil and settles everything at the destination without animating
  let skipping = false;
  async function vaiPara(target) {
    if (Math.abs(target - scroll()) <= JUMP * screenHeight || REDUCED) {
      if (lenis) lenis.scrollTo(target, { duration: 1.1 });
      else scrollTo({ top: target, behavior: REDUCED ? 'auto' : 'smooth' });
      return;
    }
    skipping = true;
    await gsap.to(veil, { autoAlpha: 1, duration: 0.3, ease: 'uv-in', overwrite: true });
    if (lenis) lenis.scrollTo(target, { immediate: true, force: true });
    else scrollTo(0, target);
    for (const t of rails) t.y = local(t);
    marks(true);
    const ready = caps.filter((c) => { const y = local(c.t); return y > c.start - 1 && y < c.end + 1; }).map((c) => c.cap.load());
    await Promise.race([Promise.all(ready), wait(700)]);
    await wait(90);
    skipping = false;
    gsap.to(veil, { autoAlpha: 0, duration: 0.55, ease: 'uv-out', overwrite: true });
  }

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    const id = a?.getAttribute('href').slice(1);
    if (!a || id === 'content') return;
    e.preventDefault();
    if (targets[id]) vaiPara(targets[id]());
  });

  // ---- the frame set follows the screen's orientation: turning the device switches the chapters (the other set's
  // leave memory) and the hero photo switches on its own (<picture>)
  PORTRAIT.addEventListener('change', () => {
    for (const c of caps) { c.cap.descarta(); c.cap = chapter(folder(c), options()); }
    for (const t of rails) { t.key = ''; t.shown = { c: null, f: 0 }; t.canvas.classList.remove('is-ready'); }
    measure();
  });

  // ---- the rest of the frames comes down on the first gesture (or after some time still on the hero)
  for (const ev of ['wheel', 'touchstart', 'pointerdown', 'keydown', 'scroll']) addEventListener(ev, releaseFrames, { once: true, passive: true });
  if (document.readyState === 'complete') setTimeout(releaseFrames, 8000);
  else addEventListener('load', () => setTimeout(releaseFrames, 8000), { once: true });

  measure();
  for (const t of rails) new ResizeObserver(measure).observe(t.canvas);
  new ResizeObserver(measure).observe(document.body); // fonts and the screen change the page's height
  addEventListener('resize', measure);
  // opened by a link with an anchor (…/#visits), the page already starts on the scene
  const initial = location.hash.slice(1);
  if (initial && initial !== 'inicio' && targets[initial]) {
    // after load: the browser first makes its own jump to the anchor's element, which sits inside the pinned stage and
    // doesn't say where the scene is in the film. Lenis re-measures the limit (the tracks gained height after it measured).
    const jump = () => {
      measure();
      const target = targets[initial]();
      if (lenis) { lenis.resize(); lenis.scrollTo(target, { immediate: true, force: true }); }
      else scrollTo(0, target);
      for (const t of rails) t.y = local(t);
      marks(true);
    };
    if (document.readyState === 'complete') requestAnimationFrame(jump);
    else addEventListener('load', () => requestAnimationFrame(jump), { once: true });
  }
  marks(true);
  caps[0].cap.load().then(measure);
  gsap.ticker.add(tick);
}
