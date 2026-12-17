// The frames of a film chapter (generated from the clips by scripts/frames.mjs, with each chapter's motion curve
// in manifest.json).
// Each frame is stored compressed (Blob) and only a window around the requested frame becomes an ImageBitmap, decoded
// off the main thread: hundreds of decoded 1600 px frames go over 1 GB, and the browser would discard and
// re-decode them mid-scroll. It downloads the first and last frames, then the rest from coarse to fine (every
// 16, 8, 4, 2, 1): whoever scrolls before it finishes sees the nearest ready frame, and the page never freezes.
// Before the person's first gesture, only the start of each chapter and the coarse pass come down (releaseFrames releases the
// rest): the page opens light on 4G and whoever leaves without scrolling doesn't download the film.
const DECODES = 4; // decodes at the same time (off the main thread)
const FIRST = 16; // frames from the start that come down before the first gesture, plus one every 8

let free = false;
const waiting = [];
const whenFree = () => (free ? Promise.resolve() : new Promise((r) => waiting.push(r)));
/** the first gesture (or some time still on the page): the chapters download the rest of the frames */
export function releaseFrames() {
  if (free) return;
  free = true;
  waiting.splice(0).forEach((r) => r());
}

/**
 * window: decoded frames on each side of the request; leftover: beyond it, the bitmap is released. On mobile, smaller:
 * the iPhone handles ~150 MB of decoded images at the same time.
 */
export function chapter(base, { simultaneous = 6, window: WINDOW = 14, leftover: LEFTOVER = 26 } = {}) {
  const c = { total: 0, width: 0, height: 0, cum: null, ready: null };
  const bitmaps = new Map();
  const decoding = new Set();
  let blobs = [];
  let request = 0;
  let scheduled = false;
  let live = true;

  // keeps the window around the request decoded, from nearest to farthest, and releases what's far
  function window() {
    scheduled = false;
    if (!live) return;
    for (const [i, b] of bitmaps) if (Math.abs(i - request) > LEFTOVER) { b.close(); bitmaps.delete(i); }
    for (let d = 0; d <= WINDOW && decoding.size < DECODES; d++) {
      for (const i of d ? [request + d, request - d] : [request]) {
        if (i < 0 || i >= c.total || bitmaps.has(i) || decoding.has(i) || !blobs[i]) continue;
        decoding.add(i);
        createImageBitmap(blobs[i])
          .then((b) => {
            if (!live || Math.abs(i - request) > LEFTOVER) b.close();
            else bitmaps.set(i, b);
          }, () => {})
          .finally(() => { decoding.delete(i); agenda(); });
        if (decoding.size >= DECODES) break;
      }
    }
  }
  const agenda = () => { if (!scheduled) { scheduled = true; queueMicrotask(window); } };

  /** requests frame i: the decode window starts turning around it */
  c.ask = (i) => {
    if (i === request) return;
    request = i;
    agenda();
  };

  /** the bitmap of frame i, if it's already decoded */
  c.exact = (i) => bitmaps.get(i) || null;

  /** [index, bitmap] of the nearest ready frame to i, or null */
  c.best = (i) => {
    if (bitmaps.has(i)) return [i, bitmaps.get(i)];
    for (let d = 1; d < c.total; d++) {
      if (bitmaps.has(i - d)) return [i - d, bitmaps.get(i - d)];
      if (bitmaps.has(i + d)) return [i + d, bitmaps.get(i + d)];
    }
    return null;
  };

  /** releases the bitmaps (chapter far from the screen); the Blobs stay, to come back without downloading again */
  c.release = () => {
    for (const b of bitmaps.values()) b.close();
    bitmaps.clear();
  };

  /** discards the whole chapter (the screen turned from upright to landscape and the film switched frame sets) */
  c.descarta = () => {
    live = false;
    c.release();
    blobs = [];
  };

  /** chapter progress 0..1 → frame (fractional), by the motion curve: the camera moves at a constant pace */
  c.frame = (p) => {
    const n = c.total - 1;
    if (p <= 0) return 0;
    if (p >= 1) return n;
    const cum = c.cum;
    if (!cum) return p * n;
    let lo = 0, hi = n;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= p) lo = m; else hi = m; }
    return lo + (p - cum[lo]) / (cum[hi] - cum[lo] || 1);
  };

  const low = (url, i) => (live ? fetch(url) : Promise.resolve(null))
    .then((r) => (r?.ok ? r.blob() : null))
    .then((b) => {
      if (!b || !live) return;
      blobs[i] = b;
      if (Math.abs(i - request) <= WINDOW) agenda();
    }, () => {});

  /** downloads the manifest and the first frame (the promise resolves with it ready); the rest follows behind */
  c.load = () => {
    if (c.ready) return c.ready;
    c.ready = fetch(`${base}/manifest.json`).then((r) => r.json()).then(async (m) => {
      c.total = m.count;
      c.width = m.width;
      c.height = m.height;
      c.cum = m.cum || null;
      blobs = new Array(m.count);
      const url = (i) => `${base}/${String(i + 1).padStart(4, '0')}.${m.ext}`;
      await low(url(request), request);
      if (live && blobs[request] && !bitmaps.has(request)) bitmaps.set(request, await createImageBitmap(blobs[request]));
      const order = [];
      const seen = new Set([request]);
      const place = (i) => { if (!seen.has(i)) { seen.add(i); order.push(i); } };
      place(0);
      place(m.count - 1);
      for (let step = 16; step >= 1; step /= 2) for (let i = 0; i < m.count; i += step) place(i);
      // before the first gesture: the whole start and one frame every 8; after, the rest, from coarse to fine
      const start = (i) => i < FIRST || i % 8 === 0 || i === m.count - 1;
      const queue = (list) => Promise.all(Array.from({ length: simultaneous }, async () => {
        for (let i; (i = list.shift()) !== undefined; ) await low(url(i), i);
      }));
      queue(order.filter(start)).then(whenFree).then(() => queue(order.filter((i) => !start(i))));
      return c;
    }).catch(() => c); // without the frames (network down), the chapter stays empty and the stage holds the last frame drawn
    return c.ready;
  };

  return c;
}
