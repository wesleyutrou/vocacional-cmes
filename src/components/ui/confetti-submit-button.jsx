"use client";
// Confetti Submit Button (biblioteca ProfitizeBuild, licença de uso no projeto): o botão de envio que mostra o envio
// inteiro numa peça só (pontinhos enquanto envia, confete e ✓ quando chega, tremida e "tentar de novo" no erro).
// Copiado do prompt original só sem as anotações de tipo (o projeto é JavaScript); as cores CMES ficam em styles.css
// (.csb-cmes), por cima das variáveis --csb-* daqui.
import * as React from "react";
const STATES = ["idle", "loading", "success", "error"];
// The default confetti palette: the button's amber and tangerine, the checkmark's mint and the ink, which gives contrast
// on a light background; in the light theme (a light pill on a dark page), the ink turns white.
const PALETTES = {
    dark: ["#ffb224", "#ff7a1a", "#63d69e", "#1d1b22", "#ffd27a"],
    light: ["#ffb224", "#ff7a1a", "#63d69e", "#ffffff", "#ffd27a"],
};
const SHAPES = ["rect", "rect", "rect", "rect", "strip", "strip", "dot", "dot", "dot", "ribbon"];
// The width springs, [stiffness, damping]. Shrinking for loading and growing back to the full space settle with no
// overshoot (the pill never leaves the button's box); with hug, sent overshoots a bit and returns, along with the burst.
const SPRING_SHRINK = [420, 38];
const SPRING_GROW = [620, 48];
const SPRING_POP = [560, 29];
const SPRING_SETTLE = [400, 36];
// React 19 hoists a <style> with href and precedence into the <head>, only once. React 18 doesn't know that: there it
// goes inside the component, hidden and with the raw CSS, because as a text child React 18's SSR would escape the quotes.
const HOISTS_STYLES = Number(React.version.split(".")[0]) >= 19;
function ButtonStyles() {
    if (HOISTS_STYLES) {
        const hoist = { href: "confetti-submit-button", precedence: "default" };
        return <style {...hoist}>{CSB_CSS}</style>;
    }
    return <style hidden dangerouslySetInnerHTML={{ __html: CSB_CSS }}/>;
}
const useIsoLayoutEffect = typeof window === "undefined" ? React.useEffect : React.useLayoutEffect;
const REDUCED = "(prefers-reduced-motion: reduce)";
function subscribeReduced(onChange) {
    if (typeof window === "undefined" || !window.matchMedia)
        return () => { };
    const mq = window.matchMedia(REDUCED);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
}
const getReduced = () => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia(REDUCED).matches;
const getReducedOnServer = () => false;
function isThenable(value) {
    return !!value && typeof value.then === "function";
}
/* -------------------------------------------------------------------------------------------------------------------
 * The icons: stroke 2 on a 24 grid, round corners. The checkmark and the arrow draw themselves through --csb-draw (1.02 → 0).
 * ----------------------------------------------------------------------------------------------------------------- */
const svgProps = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
    focusable: "false",
};
function PlaneIcon() {
    return (<svg className="csb-icon csb-icon--plane" {...svgProps}>
      <path d="M20.4 3.6 3.9 10.3l6.3 3.3 3.3 6.4z"/>
      <path d="m10.2 13.6 4.6-4.6"/>
    </svg>);
}
function CheckIcon() {
    return (<svg className="csb-icon csb-icon--check" {...svgProps} strokeWidth={2.4}>
      <path className="csb-draw" pathLength={1} d="m5.4 12.7 4.2 4.1 9-9.5"/>
    </svg>);
}
function RetryIcon() {
    return (<svg className="csb-icon csb-icon--retry" {...svgProps}>
      <path className="csb-draw" pathLength={1} d="M18.8 14.5A7.2 7.2 0 1 1 17.5 7.4M17.5 3.6v3.8h-3.8"/>
    </svg>);
}
/* -------------------------------------------------------------------------------------------------------------------
 * The pill's width on a spring (or a short ease-out, with reduced motion), frame by frame.
 * ----------------------------------------------------------------------------------------------------------------- */
class WidthSpring {
    x = 0;
    v = 0;
    to = 0;
    k = 400;
    c = 36;
    raf = 0;
    last = 0;
    tween = 0;
    from = 0;
    t0 = 0;
    onRest = null;
    /** The maximum drawn width: the button's space (the pill never leaves its box). */
    max = Infinity;
    el;
    constructor(el) {
        this.el = el;
    }
    get running() {
        return this.raf !== 0;
    }
    go(to, k, c, tween, onRest) {
        if (!this.raf) {
            this.x = this.el.offsetWidth;
            this.v = 0;
        }
        this.to = to;
        this.k = k;
        this.c = c;
        this.tween = tween;
        this.from = this.x;
        this.t0 = performance.now();
        this.onRest = onRest;
        if (Math.abs(this.x - to) < 0.5 && Math.abs(this.v) < 1) {
            this.finish();
            return;
        }
        if (!this.raf) {
            this.last = performance.now();
            this.raf = requestAnimationFrame(this.tick);
        }
    }
    stop() {
        cancelAnimationFrame(this.raf);
        this.raf = 0;
    }
    tick = (now) => {
        const dt = Math.min(1 / 30, Math.max(0, (now - this.last) / 1000));
        this.last = now;
        if (this.tween) {
            const p = Math.min(1, Math.max(0, (now - this.t0) / this.tween));
            this.x = this.from + (this.to - this.from) * (1 - Math.pow(1 - p, 3));
            if (p >= 1)
                return this.finish();
        }
        else {
            // four small steps per frame: the spring stays stable even on a long frame
            for (let i = 0; i < 4; i++) {
                const h = dt / 4;
                const a = -this.k * (this.x - this.to) - this.c * this.v;
                this.v += a * h;
                this.x += this.v * h;
            }
            if (Math.abs(this.x - this.to) < 0.2 && Math.abs(this.v) < 4)
                return this.finish();
        }
        this.el.style.width = Math.min(this.x, this.max).toFixed(2) + "px";
        this.raf = requestAnimationFrame(this.tick);
    };
    finish() {
        cancelAnimationFrame(this.raf);
        this.raf = 0;
        this.x = this.to;
        this.v = 0;
        this.el.style.width = Math.min(this.to, this.max) + "px";
        this.onRest?.();
    }
}
const RECT = 0;
const STRIP = 1;
const DOT = 2;
const RIBBON = 3;
const KIND = { rect: RECT, strip: STRIP, dot: DOT, ribbon: RIBBON };
const TAU = Math.PI * 2;
class ConfettiField {
    ctx = null;
    pieces = [];
    raf = 0;
    last = 0;
    ratio = 1;
    box = { x: 0, y: 0, w: 0, h: 0 };
    dirty = null;
    g = 1000;
    s = 1;
    h = 52;
    root;
    canvas;
    constructor(root, canvas) {
        this.root = root;
        this.canvas = canvas;
    }
    /** The flight box, clipped to the visible part: the screen and every ancestor that clips its overflow. */
    layout(spec) {
        const { cx, cy, faceW, h } = spec;
        const want = { l: cx - faceW / 2 - 3.1 * h, r: cx + faceW / 2 + 3.1 * h, t: cy - 4.2 * h, b: cy + 5.2 * h };
        const rb = this.root.getBoundingClientRect();
        // the platform's preview shrinks the component with transform: scale; the layout measurements don't change. The
        // button's height is fixed and whole, so dividing by the height gives the exact scale (1 when unscaled)
        const scale = rb.height / (this.root.offsetHeight || 1) || 1;
        const de = document.documentElement;
        let vl = 0;
        let vt = 0;
        let vr = de.clientWidth;
        let vb = de.clientHeight;
        for (let el = this.root.parentElement; el && el !== document.body && el !== de; el = el.parentElement) {
            const cs = getComputedStyle(el);
            const clips = cs.overflowX !== "visible" || cs.overflowY !== "visible" || /paint|strict|content/.test(cs.contain || "");
            if (!clips)
                continue;
            const r = el.getBoundingClientRect();
            const k = el.offsetWidth ? r.width / el.offsetWidth : 1;
            const l = r.left + el.clientLeft * k;
            const t = r.top + el.clientTop * k;
            vl = Math.max(vl, l);
            vt = Math.max(vt, t);
            vr = Math.min(vr, l + el.clientWidth * k);
            vb = Math.min(vb, t + el.clientHeight * k);
        }
        // in whole px and 1 px inside the visible part: the layer never touches the edge of whatever scrolls
        const x = Math.ceil(Math.max(want.l, (vl - rb.left) / scale));
        const y = Math.ceil(Math.max(want.t, (vt - rb.top) / scale));
        const R = Math.floor(Math.min(want.r, (vr - rb.left) / scale - 1));
        const B = Math.floor(Math.min(want.b, (vb - rb.top) / scale - 1));
        if (R - x < 8 || B - y < 8)
            return null;
        const ratio = Math.min(3, Math.max(1, (window.devicePixelRatio || 1) * scale));
        return { box: { x, y, w: R - x, h: B - y }, ratio };
    }
    place(box, ratio) {
        const bw = Math.max(1, Math.round(box.w * ratio));
        const bh = Math.max(1, Math.round(box.h * ratio));
        const st = this.canvas.style;
        st.left = box.x + "px";
        st.top = box.y + "px";
        st.width = box.w + "px";
        st.height = box.h + "px";
        const resized = this.canvas.width !== bw || this.canvas.height !== bh;
        if (this.canvas.width !== bw)
            this.canvas.width = bw;
        if (this.canvas.height !== bh)
            this.canvas.height = bh;
        if (!resized && (this.box.x !== box.x || this.box.y !== box.y || this.ratio !== ratio) && this.ctx) {
            // the layer moved but kept its size: what was drawn no longer applies
            this.ctx.setTransform(1, 0, 0, 1, 0, 0);
            this.ctx.clearRect(0, 0, bw, bh);
        }
        if (this.box.x !== box.x || this.box.y !== box.y || this.ratio !== ratio)
            this.dirty = null;
        this.box = box;
        this.ratio = ratio;
    }
    /** Reserves the layer before the burst (while loading), so the confetti's first frame doesn't pay for the memory. */
    prepare(spec) {
        if (this.raf)
            return;
        const l = this.layout(spec);
        if (l)
            this.place(l.box, l.ratio);
    }
    burst(spec, opts) {
        const l = this.layout(spec);
        if (!l)
            return;
        this.place(l.box, l.ratio);
        const ctx = this.ctx || (this.ctx = this.canvas.getContext("2d"));
        if (!ctx)
            return;
        const s = (this.s = spec.h / 52);
        this.h = spec.h;
        this.g = 1000 * s;
        const tones = opts.colors.map(c => toneSet(ctx, c));
        const kinds = opts.shapes.map(k => KIND[k] ?? RECT);
        const count = Math.max(0, Math.min(300, Math.round(opts.count)));
        const R = Math.random;
        for (let i = 0; i < count; i++) {
            const xn = R() * 2 - 1;
            const ang = -Math.PI / 2 + xn * 0.42 + (R() - 0.5) * 0.72;
            const sp = (760 + R() * 480) * s * (1 - Math.abs(xn) * 0.16);
            const kind = kinds.length ? kinds[Math.floor(R() * kinds.length)] : RECT;
            const tone = tones.length ? tones[Math.floor(R() * tones.length)] : ["#000", "#000", "#000"];
            let w;
            let h;
            if (kind === STRIP) {
                w = (2.7 + R() * 1.2) * s;
                h = (12 + R() * 7) * s;
            }
            else if (kind === DOT) {
                w = h = (4.8 + R() * 2.8) * s;
            }
            else if (kind === RIBBON) {
                w = (14 + R() * 7) * s;
                h = (2 + R() * 0.6) * s;
            }
            else {
                w = (6.8 + R() * 4) * s;
                h = (9.5 + R() * 5) * s;
            }
            this.pieces.push({
                x: spec.cx + xn * spec.faceW * 0.36,
                y: spec.cy + (R() - 0.5) * spec.h * 0.36,
                vx: Math.cos(ang) * sp,
                vy: Math.sin(ang) * sp,
                rot: R() * TAU,
                vr: (R() < 0.5 ? -1 : 1) * (4 + R() * 8),
                flip: R() * TAU,
                vf: (R() < 0.5 ? -1 : 1) * (6 + R() * 9),
                sway: R() * TAU,
                vs: 3 + R() * 3,
                w,
                h,
                kind,
                k: (kind === DOT ? 3.4 : 4.4) * (0.78 + R() * 0.5),
                // negative age = not out yet: the burst spreads over ~70 ms, after a 40 ms wait
                age: -(0.04 + R() * 0.07),
                life: 1.7 + R() * 0.7,
                light: tone[0],
                front: tone[1],
                back: tone[2],
            });
        }
        if (!this.raf) {
            this.last = performance.now();
            this.raf = requestAnimationFrame(this.tick);
        }
    }
    tick = (now) => {
        const ctx = this.ctx;
        if (!ctx)
            return;
        const dt = Math.min(1 / 30, Math.max(0, (now - this.last) / 1000));
        this.last = now;
        const r = this.ratio;
        const { x: bx, y: by, w: bw, h: bh } = this.box;
        const g = this.g;
        // the pieces fade out as they near the layer's edge (almost one button height), never cut off abruptly
        const fadeEdge = 0.9 * this.h;
        const swayMax = 7 * this.s;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        if (this.dirty)
            ctx.clearRect(this.dirty.x, this.dirty.y, this.dirty.w, this.dirty.h);
        ctx.lineCap = "round";
        let x0 = Infinity;
        let y0 = Infinity;
        let x1 = -Infinity;
        let y1 = -Infinity;
        let alive = 0;
        let dead = 0;
        const pieces = this.pieces;
        for (let i = 0; i < pieces.length; i++) {
            const p = pieces[i];
            if (p.age < 0) {
                p.age += dt;
                alive++;
                continue;
            }
            p.age += dt;
            if (p.age >= p.life) {
                dead++;
                continue;
            }
            alive++;
            const c = Math.cos(p.flip);
            const face = p.kind === DOT ? 1 : Math.abs(c);
            const k = p.kind === DOT ? p.k : p.k * (0.62 + 0.55 * face);
            p.vx -= k * p.vx * dt;
            p.vy += (g - k * p.vy) * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.rot += p.vr * dt;
            p.vr *= 1 - Math.min(1, 0.9 * dt);
            p.flip += p.vf * dt;
            p.sway += p.vs * dt;
            const swayIn = Math.min(1, Math.max(0, (p.age - 0.4) / 0.8));
            const px = p.x + Math.sin(p.sway) * swayMax * swayIn - bx;
            const py = p.y - by;
            const rem = p.life - p.age;
            let a = rem < 0.6 ? rem / 0.6 : 1;
            const edge = Math.min(px, py, bw - px, bh - py) / fadeEdge;
            if (edge < 1)
                a *= Math.max(0, edge);
            if (a <= 0.01)
                continue;
            ctx.globalAlpha = a;
            if (p.kind === DOT) {
                ctx.fillStyle = c > 0.7 ? p.light : p.front;
                ctx.setTransform(r, 0, 0, r, px * r, py * r);
                ctx.beginPath();
                ctx.arc(0, 0, p.w / 2, 0, TAU);
                ctx.fill();
            }
            else {
                const sy = Math.max(0.08, face);
                const cs = Math.cos(p.rot);
                const sn = Math.sin(p.rot);
                ctx.setTransform(cs * r, sn * r, -sn * sy * r, cs * sy * r, px * r, py * r);
                const tone = c > 0.62 ? p.light : c > -0.12 ? p.front : p.back;
                if (p.kind === RIBBON) {
                    const half = p.w / 2;
                    const amp = p.w * 0.26 * Math.sin(p.sway * 1.7);
                    ctx.strokeStyle = c > 0.3 ? p.light : p.front;
                    ctx.lineWidth = p.h;
                    ctx.beginPath();
                    ctx.moveTo(-half, 0);
                    ctx.bezierCurveTo(-half / 3, -amp, half / 3, amp, half, 0);
                    ctx.stroke();
                }
                else {
                    ctx.fillStyle = tone;
                    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
                }
            }
            const m = Math.max(p.w, p.h) * 0.8 + 2;
            if (px - m < x0)
                x0 = px - m;
            if (py - m < y0)
                y0 = py - m;
            if (px + m > x1)
                x1 = px + m;
            if (py + m > y1)
                y1 = py + m;
        }
        ctx.globalAlpha = 1;
        if (dead)
            this.pieces = pieces.filter(p => p.age < p.life);
        if (x0 < x1) {
            const dx = Math.max(0, Math.floor(x0 * r));
            const dy = Math.max(0, Math.floor(y0 * r));
            this.dirty = { x: dx, y: dy, w: Math.ceil(x1 * r) - dx + 1, h: Math.ceil(y1 * r) - dy + 1 };
        }
        else
            this.dirty = null;
        if (!alive) {
            this.raf = 0;
            this.release();
            return;
        }
        this.raf = requestAnimationFrame(this.tick);
    };
    /** Gives back the layer's memory (it stays 0 × 0 until the next burst). */
    release() {
        if (this.raf)
            return;
        this.dirty = null;
        this.canvas.width = 0;
        this.canvas.height = 0;
        this.canvas.style.width = "0px";
        this.canvas.style.height = "0px";
    }
    destroy() {
        cancelAnimationFrame(this.raf);
        this.raf = 0;
        this.pieces = [];
        this.release();
    }
}
/** Three tones of a color: the glint (facing the light), the front and the back. Dark colors glint less (no graying). */
function toneSet(ctx, color) {
    ctx.fillStyle = "#000000";
    ctx.fillStyle = color;
    const value = String(ctx.fillStyle);
    const m = /^#([0-9a-f]{6})$/i.exec(value);
    if (!m)
        return [value, value, value];
    const n = parseInt(m[1], 16);
    const rgb = [n >> 16, (n >> 8) & 255, n & 255];
    const lum = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
    const mix = (to, t) => "rgb(" + rgb.map(v => Math.round(v + (to - v) * t)).join(",") + ")";
    return [mix(255, lum > 0.3 ? 0.36 : 0.12), value, mix(0, 0.13)];
}
/* -------------------------------------------------------------------------------------------------------------------
 * The button
 * ----------------------------------------------------------------------------------------------------------------- */
export const ConfettiSubmitButton = React.forwardRef(function ConfettiSubmitButton({ children = "Send", onClick, status, onStatusChange, loadingLabel = "Sending", successLabel = "Sent", errorLabel = "Try again", icon, minLoading = 900, successDuration = 3000, errorDuration = 2600, theme = "dark", size = "md", hug = false, align = "center", confetti = true, confettiCount = 80, confettiColors, confettiShapes, className, style, disabled, onPointerDown, onPointerUp, onPointerLeave, onPointerCancel, ...rest }, forwardedRef) {
    const controlled = status !== undefined;
    const [own, setOwn] = React.useState("idle");
    const requested = status ?? own;
    // shown is the state on screen; prev, the one leaving; moved, whether a change happened (until then, nothing animates)
    const [view, setView] = React.useState(() => ({ shown: requested, prev: null, moved: false }));
    const shown = view.shown;
    const reduced = React.useSyncExternalStore(subscribeReduced, getReduced, getReducedOnServer);
    const [ready, setReady] = React.useState(false);
    const rootRef = React.useRef(null);
    const btnRef = React.useRef(null);
    const faceRef = React.useRef(null);
    const canvasRef = React.useRef(null);
    const sizers = React.useRef({});
    const springRef = React.useRef(null);
    const fieldRef = React.useRef(null);
    const loadingAt = React.useRef(0);
    const runRef = React.useRef(0);
    const alive = React.useRef(true);
    // what the effects read at run time, without becoming dependencies (new arrays on each render restart nothing)
    const fill = !hug;
    const now = { onStatusChange, fill, align, shown, reduced, confetti, confettiCount, confettiColors, confettiShapes, theme };
    const latest = React.useRef(now);
    useIsoLayoutEffect(() => {
        latest.current = now;
    });
    const setBtn = React.useCallback((el) => {
        btnRef.current = el;
        if (typeof forwardedRef === "function")
            forwardedRef(el);
        else if (forwardedRef)
            forwardedRef.current = el;
    }, [forwardedRef]);
    const request = React.useCallback((next) => {
        if (!controlled)
            setOwn(next);
        latest.current.onStatusChange?.(next);
    }, [controlled]);
    React.useEffect(() => {
        alive.current = true;
        let r2 = 0;
        // transitions only apply once mounting settles (two frames): nothing flashes on the first one
        const r1 = requestAnimationFrame(() => {
            r2 = requestAnimationFrame(() => setReady(true));
        });
        return () => {
            alive.current = false;
            cancelAnimationFrame(r1);
            cancelAnimationFrame(r2);
        };
    }, []);
    // the requested state becomes the on-screen state (before paint: the change lands in the same frame as the click);
    // loading holds for at least minLoading
    useIsoLayoutEffect(() => {
        if (requested === shown)
            return;
        const go = () => setView(v => (v.shown === requested ? v : { shown: requested, prev: v.shown, moved: true }));
        const wait = shown === "loading" && requested !== "idle" ? loadingAt.current + minLoading - performance.now() : 0;
        if (wait > 0) {
            const t = window.setTimeout(go, wait);
            return () => window.clearTimeout(t);
        }
        go();
    }, [requested, shown, minLoading]);
    // sent and error go back on their own (when controlled, the button asks to go back)
    React.useEffect(() => {
        if (shown !== "success" && shown !== "error")
            return;
        const ms = shown === "success" ? successDuration : errorDuration;
        if (!(ms >= 0 && ms < Infinity))
            return;
        const t = window.setTimeout(() => request("idle"), ms);
        return () => window.clearTimeout(t);
    }, [shown, successDuration, errorDuration, request]);
    // the width the pill wants in each state: the whole space (the default, in the labeled states) or the content's,
    // measured on the hidden sizer
    const targetFor = React.useCallback((s) => {
        const btn = btnRef.current;
        if (latest.current.fill && s !== "loading" && btn)
            return btn.clientWidth;
        return sizers.current[s]?.offsetWidth ?? 0;
    }, []);
    // when the resting width is the CSS's own (then it follows the space by itself, without measuring)
    const restsOnCss = React.useCallback((s) => (latest.current.fill ? s !== "loading" : s === "idle"), []);
    const burstSpec = React.useCallback(() => {
        const btn = btnRef.current;
        if (!btn)
            return null;
        const h = btn.offsetHeight;
        const slot = btn.clientWidth;
        const faceW = targetFor("success");
        const a = latest.current.align;
        const left = a === "start" ? 0 : a === "end" ? slot - faceW : (slot - faceW) / 2;
        return { cx: btn.offsetLeft + left + faceW / 2, cy: btn.offsetTop + h / 2, faceW, h };
    }, [targetFor]);
    useIsoLayoutEffect(() => {
        const root = rootRef.current;
        const canvas = canvasRef.current;
        if (root && canvas)
            fieldRef.current = new ConfettiField(root, canvas);
        return () => {
            fieldRef.current?.destroy();
            fieldRef.current = null;
            springRef.current?.stop();
        };
    }, []);
    // mounted already in a state other than idle (controlled): the width goes straight there, without animating
    useIsoLayoutEffect(() => {
        const face = faceRef.current;
        const s = latest.current.shown;
        if (face && !restsOnCss(s))
            face.style.width = targetFor(s) + "px";
    }, [targetFor, restsOnCss]);
    // each state change (and only that): the width spring, the confetti layer and the burst
    useIsoLayoutEffect(() => {
        if (!view.moved)
            return;
        const face = faceRef.current;
        if (!face)
            return;
        const l = latest.current;
        if (!springRef.current)
            springRef.current = new WidthSpring(face);
        const spring = springRef.current;
        const s = shown;
        const [k, c] = s === "loading" ? SPRING_SHRINK : l.fill ? SPRING_GROW : s === "success" ? SPRING_POP : SPRING_SETTLE;
        spring.max = btnRef.current?.clientWidth || Infinity;
        spring.go(targetFor(s), k, c, l.reduced ? 150 : 0, () => {
            if (restsOnCss(s))
                face.style.width = "";
        });
        const field = fieldRef.current;
        if (!field)
            return;
        const wantsConfetti = l.confetti && !l.reduced;
        if (s === "success" && wantsConfetti) {
            const spec = burstSpec();
            if (spec)
                field.burst(spec, {
                    count: l.confettiCount,
                    colors: l.confettiColors?.length ? l.confettiColors : PALETTES[l.theme],
                    shapes: l.confettiShapes?.length ? l.confettiShapes : SHAPES,
                });
        }
        else if (s === "loading" && wantsConfetti) {
            // the layer is reserved after the shrink settles, so it doesn't weigh on the first frame of either
            const t = window.setTimeout(() => {
                const spec = burstSpec();
                if (spec)
                    field.prepare(spec);
            }, 320);
            return () => window.clearTimeout(t);
        }
        else
            field.release();
    }, [shown, view.moved, targetFor, restsOnCss, burstSpec]);
    useIsoLayoutEffect(() => {
        if (shown === "loading")
            loadingAt.current = performance.now();
    }, [shown]);
    // the content changed width (a font that loaded, a new label, a space that changed): the pill follows
    React.useEffect(() => {
        if (typeof ResizeObserver === "undefined")
            return;
        const face = faceRef.current;
        const btn = btnRef.current;
        if (!face || !btn)
            return;
        const ro = new ResizeObserver(() => {
            const s = latest.current.shown;
            const spring = springRef.current;
            const to = targetFor(s);
            if (spring)
                spring.max = btn.clientWidth || Infinity;
            if (spring?.running)
                spring.to = to;
            else if (!restsOnCss(s))
                face.style.width = to + "px";
        });
        ro.observe(btn);
        for (const s of STATES) {
            const el = sizers.current[s];
            if (el)
                ro.observe(el);
        }
        return () => ro.disconnect();
    }, [targetFor, restsOnCss]);
    const busy = shown === "loading" || shown === "success" || requested === "loading";
    const handleClick = (event) => {
        // busy: the click does nothing and doesn't submit the form again (Enter in a field also ends up here)
        if (busy) {
            event.preventDefault();
            return;
        }
        const result = onClick?.(event);
        if (controlled || !isThenable(result))
            return;
        const run = ++runRef.current;
        request("loading");
        Promise.resolve(result).then(() => {
            if (alive.current && run === runRef.current)
                request("success");
        }, () => {
            if (alive.current && run === runRef.current)
                request("error");
        });
    };
    // the click also shrinks it with synthetic pointer events (:active only works for a real mouse and keyboard).
    // The mark is data-sink, not data-pressed: a page that styles [data-pressed] around it (a clickable card, for
    // example) would react too
    const press = (el, on) => {
        if (on && !busy && !disabled)
            el.setAttribute("data-sink", "");
        else
            el.removeAttribute("data-sink");
    };
    const iconNode = icon === undefined ? <PlaneIcon /> : icon;
    const content = {
        idle: (<>
          {iconNode}
          <span className="csb-text">{children}</span>
        </>),
        loading: (<span className="csb-dots" aria-hidden="true">
          <i style={{ "--i": 0 }}/>
          <i style={{ "--i": 1 }}/>
          <i style={{ "--i": 2 }}/>
        </span>),
        success: (<>
          <CheckIcon />
          <span className="csb-text">{successLabel}</span>
        </>),
        error: (<>
          <RetryIcon />
          <span className="csb-text">{errorLabel}</span>
        </>),
    };
    const phase = (s) => !view.moved ? (s === shown ? "rest" : "wait") : s === shown ? "in" : s === view.prev ? "out" : "wait";
    const announce = shown === "loading" ? loadingLabel + "…" : shown === "success" ? successLabel : shown === "error" ? errorLabel : "";
    return (<span ref={rootRef} className={"csb" + (className ? " " + className : "")} style={style} data-theme={theme} data-size={size} data-state={shown} data-align={align} data-hug={hug ? "" : undefined} data-busy={busy ? "" : undefined} data-moved={view.moved ? "" : undefined} data-ready={ready ? "" : undefined}>
        <ButtonStyles />
        <canvas ref={canvasRef} className="csb-canvas" width={0} height={0} aria-hidden="true"/>
        <button ref={setBtn} className="csb-btn" disabled={disabled} aria-busy={shown === "loading" ? true : undefined} aria-disabled={busy ? true : undefined} onClick={handleClick} onPointerDown={e => {
            press(e.currentTarget, true);
            onPointerDown?.(e);
        }} onPointerUp={e => {
            press(e.currentTarget, false);
            onPointerUp?.(e);
        }} onPointerLeave={e => {
            press(e.currentTarget, false);
            onPointerLeave?.(e);
        }} onPointerCancel={e => {
            press(e.currentTarget, false);
            onPointerCancel?.(e);
        }} {...rest}>
          <span className="csb-sizers" aria-hidden="true">
            {STATES.map(s => (<span key={s} ref={el => {
                sizers.current[s] = el;
            }} className={"csb-row csb-row--" + s}>
                {content[s]}
              </span>))}
          </span>
          <span ref={faceRef} className="csb-face">
            <span className="csb-clip">
              {STATES.map(s => (<span key={s} className={"csb-row csb-row--" + s + " csb-layer"} data-phase={phase(s)} aria-hidden={s === shown ? undefined : true}>
                  {content[s]}
                  {s === "loading" && <span className="csb-sr">{loadingLabel}</span>}
                </span>))}
            </span>
          </span>
        </button>
        <span className="csb-sr" aria-live="polite" aria-atomic="true">
          {announce}
        </span>
      </span>);
});
const CSB_CSS = `
/* sizes and colors: md and the dark theme (an ink pill, for light pages) by default */
@property --csb-draw { syntax: "<number>"; inherits: true; initial-value: 0; }
.csb {
  --csb-h: 52px;
  --csb-fs: 16px;
  --csb-px: 24px;
  --csb-gap: 9px;
  --csb-icon: 18px;
  --csb-dot: 6.5px;
  --csb-radius: 999px;
  --csb-weight: 600;
  --csb-font: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  --csb-bg: #17151b;
  --csb-bg-hover: #24212a;
  --csb-fg: #fbf7f0;
  --csb-accent: #ffb224;
  --csb-success: #63d69e;
  --csb-danger: #ff6b5c;
  --csb-ring: #b4650b;
  --csb-highlight: inset 0 1px 0 rgba(255, 255, 255, .09);
  --csb-shadow: 0 1px 1px rgba(23, 21, 27, .14), 0 3px 8px -2px rgba(23, 21, 27, .2), 0 12px 24px -12px rgba(23, 21, 27, .45);
  --csb-shadow-hover: 0 1px 1px rgba(23, 21, 27, .14), 0 5px 12px -3px rgba(23, 21, 27, .24), 0 18px 32px -14px rgba(23, 21, 27, .5);
  --csb-ease-out: cubic-bezier(.23, 1, .32, 1);
  --csb-ease-in-out: cubic-bezier(.77, 0, .175, 1);
  --csb-ease-sine: cubic-bezier(.37, 0, .63, 1);
}
.csb[data-size="sm"] { --csb-h: 44px; --csb-fs: 14.5px; --csb-px: 19px; --csb-gap: 8px; --csb-icon: 16px; --csb-dot: 5.5px; }
.csb[data-size="lg"] { --csb-h: 58px; --csb-fs: 17.5px; --csb-px: 27px; --csb-gap: 10px; --csb-icon: 20px; --csb-dot: 7px; }
.csb[data-theme="light"] {
  --csb-bg: #fffdf9;
  --csb-bg-hover: #f3eee6;
  --csb-fg: #17151b;
  --csb-accent: #e8890c;
  --csb-success: #1f9d61;
  --csb-danger: #e2483b;
  --csb-ring: #ffb224;
  --csb-highlight: inset 0 -1px 0 rgba(23, 21, 27, .1);
  --csb-shadow: 0 1px 2px rgba(0, 0, 0, .3), 0 12px 26px -12px rgba(0, 0, 0, .6);
  --csb-shadow-hover: 0 1px 2px rgba(0, 0, 0, .3), 0 18px 34px -14px rgba(0, 0, 0, .7);
}

/* the button's space: the widest label, fixed height; the pill changes width inside it */
.csb {
  position: relative;
  isolation: isolate;
  display: inline-grid;
  max-width: 100%;
  vertical-align: middle;
  font-family: var(--csb-font);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
.csb, .csb *, .csb *::before, .csb *::after { box-sizing: border-box; }
.csb:not([data-ready]) *, .csb:not([data-ready]) *::before, .csb:not([data-ready]) *::after { transition: none !important; }

.csb-canvas { position: absolute; left: 0; top: 0; z-index: 0; display: block; width: 0; height: 0; pointer-events: none; }

.csb-btn {
  position: relative;
  z-index: 1;
  display: grid;
  width: 100%;
  min-width: 0;
  height: var(--csb-h);
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: var(--csb-radius);
  background: none;
  color: var(--csb-fg);
  font: inherit;
  font-size: var(--csb-fs);
  font-weight: var(--csb-weight);
  line-height: 1;
  letter-spacing: -.01em;
  text-align: center;
  text-transform: none;
  cursor: pointer;
  outline: none;
  transition: none;
  -webkit-appearance: none;
  appearance: none;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
  -webkit-user-select: none;
  user-select: none;
}
/* focus shows on the pill, not the space: it beats the global button:focus { outline } of templates (Vite's, for example) */
.csb-btn:focus, .csb-btn:focus-visible { outline: none; }
.csb[data-state="loading"] .csb-btn { cursor: progress; }
.csb[data-state="success"] .csb-btn { cursor: default; }
.csb-btn:disabled { cursor: not-allowed; }

/* the hidden sizers: give the space the width of the widest label and measure each state */
.csb-sizers { grid-area: 1 / 1; display: grid; height: 0; overflow: hidden; visibility: hidden; }
.csb-sizers > .csb-row { grid-area: 1 / 1; justify-self: start; height: auto; }
.csb-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--csb-gap);
  height: 100%;
  padding: 0 var(--csb-px);
  white-space: nowrap;
}
.csb-row--loading { min-width: calc(var(--csb-h) * 1.9); }
.csb-text { display: block; padding-bottom: .04em; }

/* the pill: at rest, the whole space (or, with hug, the idle label's width); during changes, the spring's */
.csb-face {
  position: absolute;
  inset: 0;
  margin: 0 auto;
  width: 100%;
  border-radius: var(--csb-radius);
  background-color: var(--csb-bg);
  box-shadow: var(--csb-highlight), var(--csb-shadow);
  transition: background-color .3s ease, box-shadow .25s ease, opacity .2s ease, translate .22s var(--csb-ease-out), scale .16s var(--csb-ease-out);
}
.csb[data-align="start"] .csb-face { margin: 0 auto 0 0; }
.csb[data-align="end"] .csb-face { margin: 0 0 0 auto; }
.csb[data-hug] .csb-face { width: -webkit-fit-content; width: fit-content; }
.csb-clip { position: relative; display: block; height: 100%; border-radius: inherit; overflow: hidden; clip-path: inset(0 round var(--csb-radius)); }

.csb[data-state="success"] .csb-face { background-color: color-mix(in srgb, var(--csb-success) 9%, var(--csb-bg)); }
.csb[data-state="error"] .csb-face { background-color: color-mix(in srgb, var(--csb-danger) 11%, var(--csb-bg)); }

/* hover (mouse only): the shadow grows and the idle pill lightens; with motion, the pill rises 1 px and the icon moves */
@media (hover: hover) and (pointer: fine) {
  .csb:not([data-busy]) .csb-btn:hover:not(:disabled) .csb-face { box-shadow: var(--csb-highlight), var(--csb-shadow-hover); }
  .csb[data-state="idle"] .csb-btn:hover:not(:disabled) .csb-face { background-color: var(--csb-bg-hover); }
}
@media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) {
  .csb:not([data-busy]) .csb-btn:hover:not(:disabled) .csb-face { translate: 0 -1px; }
  .csb:not([data-busy]) .csb-btn:hover:not(:disabled) .csb-icon--plane { translate: 2px -2px; rotate: -4deg; }
  .csb:not([data-busy]) .csb-btn:hover:not(:disabled) .csb-icon--retry { rotate: 40deg; }
}
/* the click: the pill shrinks to 0.97 (with reduced motion, it only dims a little) */
@media (prefers-reduced-motion: no-preference) {
  .csb:not([data-busy]) .csb-btn:active:not(:disabled) .csb-face,
  .csb:not([data-busy]) .csb-btn[data-sink] .csb-face { scale: .97; }
}
@media (prefers-reduced-motion: reduce) {
  .csb:not([data-busy]) .csb-btn:active:not(:disabled) .csb-face,
  .csb:not([data-busy]) .csb-btn[data-sink] .csb-face { opacity: .86; }
}
.csb-btn:focus-visible .csb-face { outline: 2px solid var(--csb-ring); outline-offset: 3px; }
.csb-btn:disabled .csb-face { opacity: .42; box-shadow: none; }

/* the labels: the outgoing one rises and dissolves; the incoming one comes up from below and settles */
.csb-layer { opacity: 0; }
.csb-layer.csb-row--idle { position: relative; }
.csb-layer:not(.csb-row--idle) { position: absolute; inset: 0; }
.csb-layer[data-phase="rest"], .csb-layer[data-phase="in"] { opacity: 1; }
.csb-layer[data-phase="in"] { animation: csb-in .3s var(--csb-ease-out) .07s both; }
.csb-layer[data-phase="out"] { animation: csb-out .17s var(--csb-ease-out) both; }
@keyframes csb-in {
  from { opacity: 0; transform: translateY(calc(var(--csb-h) * .15)); filter: blur(5px); }
  to { opacity: 1; transform: translateY(0); filter: blur(0); }
}
@keyframes csb-out {
  from { opacity: 1; transform: translateY(0); filter: blur(0); }
  to { opacity: 0; transform: translateY(calc(var(--csb-h) * -.15)); filter: blur(5px); }
}

/* the icons */
.csb-icon { display: block; flex: none; width: var(--csb-icon); height: var(--csb-icon); overflow: visible; transition: translate .25s var(--csb-ease-out), rotate .4s var(--csb-ease-out); }
.csb-icon--plane { color: var(--csb-accent); }
.csb-icon--check { color: var(--csb-success); }
.csb-icon--retry { color: var(--csb-danger); }
.csb-draw { stroke-dasharray: 1 1.2; stroke-dashoffset: var(--csb-draw); }
/* the paper plane flies off on click and a new one arrives from the left on the way back */
.csb-layer[data-phase="out"] .csb-icon--plane { animation: csb-fly .3s var(--csb-ease-out) both; }
.csb-layer[data-phase="in"] .csb-icon--plane { animation: csb-arrive .55s var(--csb-ease-out) .12s both; }
@keyframes csb-fly { to { transform: translate(11px, -9px) rotate(-8deg); opacity: 0; } }
@keyframes csb-arrive { from { transform: translate(-9px, 6px) rotate(6deg); opacity: 0; } }
/* the checkmark and the arrow draw themselves */
.csb-layer[data-phase="in"] .csb-icon--check { animation: csb-draw .42s var(--csb-ease-out) .16s both; }
.csb-layer[data-phase="in"] .csb-icon--retry { animation: csb-draw .5s var(--csb-ease-out) .1s both; }
@keyframes csb-draw { from { --csb-draw: 1.02; } to { --csb-draw: 0; } }

/* the dots: come in one by one and keep going in a wave */
.csb-dots { display: flex; align-items: center; gap: calc(var(--csb-dot) * .8); }
.csb-dots > i { display: block; width: var(--csb-dot); height: var(--csb-dot); }
.csb-dots > i::before { content: ""; display: block; width: 100%; height: 100%; border-radius: 50%; background: var(--csb-accent); }
.csb-layer[data-phase="in"] .csb-dots > i { animation: csb-dot-in .26s var(--csb-ease-out) both; animation-delay: calc(40ms + var(--i) * 50ms); }
.csb-layer:not([data-phase="wait"]) .csb-dots > i::before { animation: csb-wave 1.1s var(--csb-ease-sine) infinite; animation-delay: calc(.26s + var(--i) * .14s); }
@keyframes csb-dot-in { from { opacity: 0; transform: translateY(70%); } }
@keyframes csb-wave {
  0%, 56%, 100% { transform: translateY(0); opacity: .5; }
  24% { transform: translateY(-75%); opacity: 1; }
}

/* the error: a short shake that loses strength */
.csb[data-moved][data-state="error"] .csb-face { animation: csb-shake .44s linear both; }
@keyframes csb-shake {
  0% { transform: translateX(0); }
  14% { transform: translateX(-6px); }
  30% { transform: translateX(5px); }
  46% { transform: translateX(-3.5px); }
  62% { transform: translateX(2px); }
  80% { transform: translateX(-.8px); }
  100% { transform: translateX(0); }
}

.csb-sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; border: 0; overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap; }

/* reduced motion: no movement or shake; changes as a short fade; the sent state lights up a ring */
@media (prefers-reduced-motion: reduce) {
  .csb-layer[data-phase="in"] { animation: csb-fade-in .16s ease both; }
  .csb-layer[data-phase="out"] { animation: csb-fade-out .12s ease both; }
  .csb .csb-layer .csb-icon, .csb .csb-layer .csb-dots > i, .csb .csb-layer .csb-dots > i::before { animation: none; }
  .csb .csb-layer:not([data-phase="wait"]) .csb-dots { animation: csb-pulse 1.4s ease-in-out infinite; }
  .csb[data-moved][data-state="error"] .csb-face { animation: none; }
  .csb .csb-face, .csb .csb-icon { transition-property: background-color, box-shadow, opacity; }
  .csb-face::after { content: ""; position: absolute; inset: -4px; border-radius: inherit; box-shadow: 0 0 0 2px var(--csb-success); opacity: 0; pointer-events: none; }
  .csb[data-moved][data-state="success"] .csb-face::after { animation: csb-ring 1.2s ease both; }
}
@keyframes csb-fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes csb-fade-out { from { opacity: 1; } to { opacity: 0; } }
@keyframes csb-pulse { 0%, 100% { opacity: .55; } 50% { opacity: 1; } }
@keyframes csb-ring { 0% { opacity: 0; } 25% { opacity: .7; } 100% { opacity: 0; } }
`;
