/* Murder Monkey — site script */
(() => {
"use strict";

/* ------------------------------------------------------------------
   LINKS: paste your real URLs here. Empty = button says "not live yet".
   store: when set, a "Get the game" button appears next to Discord.
------------------------------------------------------------------- */
const LINKS = {
  discord: "",
  store: ""
};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const html = document.documentElement;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const rnd = Math.random, TAU = Math.PI * 2;

/* ---------- links + toast ---------- */
const toast = $("#toast");
let toastT;
function say(msg) {
  toast.textContent = msg;
  toast.classList.add("on");
  clearTimeout(toastT);
  toastT = setTimeout(() => toast.classList.remove("on"), 2600);
}
for (const a of $$("[data-link]")) {
  const kind = a.dataset.link, url = LINKS[kind];
  if (url) { a.href = url; a.target = "_blank"; a.rel = "noopener"; a.hidden = false; }
  else if (kind === "discord") a.addEventListener("click", e => { e.preventDefault(); say("The Discord invite is not live yet."); });
}

/* ---------- the role this visit is dealt ---------- */
const ROLES = [["Innocent", "var(--teal)"], ["The Sheriff", "var(--gold)"], ["The Murderer", "var(--red-hi)"]];
const dealt = rnd(), mine = ROLES[dealt < .7 ? 0 : dealt < .85 ? 1 : 2];
const myRole = $("#myRole");
myRole.textContent = mine[0];
myRole.style.color = mine[1];

/* ==================================================================
   Particle mascot: every shape is a cloud of points sampled from
   simple solids, and the cloud morphs from one shape to the next.
=================================================================== */
const cv = $("#fx"), ctx = cv.getContext("2d");
let W = 0, H = 0, img, buf;
function size() {
  W = cv.width = Math.max(2, innerWidth);
  H = cv.height = Math.max(2, innerHeight);
  img = ctx.createImageData(W, H);
  buf = new Uint32Array(img.data.buffer);
}
size();
addEventListener("resize", size);

const N = innerWidth < 820 ? 16000 : 36000;

const FUR = [250, 46, 54], BONE = [240, 233, 222], STEEL = [196, 208, 220], BLOOD = [255, 58, 62],
      GLOW = [255, 118, 96], GOLD = [255, 194, 74], BROWN = [214, 134, 74], TEAL = [120, 206, 218], GRIP = [112, 64, 46];

function inPoly(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
function inside(q, x, y, z) {
  if (q.t === 0) {
    const a = (x - q.c[0]) / q.r[0], b = (y - q.c[1]) / q.r[1], c = (z - q.c[2]) / q.r[2];
    return a * a + b * b + c * c < .94;
  }
  const px = x - q.a[0], py = y - q.a[1], pz = z - q.a[2];
  let t = (px * q.ax[0] + py * q.ax[1] + pz * q.ax[2]) / (q.L * q.L);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const dx = px - q.ax[0] * t, dy = py - q.ax[1] * t, dz = pz - q.ax[2] * t, r = (q.ra + (q.rb - q.ra) * t) * .96;
  return dx * dx + dy * dy + dz * dz < r * r;
}
function sample(q, o) {
  if (q.t === 0) {                      // ellipsoid
    const u = rnd() * 2 - 1, th = rnd() * TAU, s = Math.sqrt(1 - u * u);
    const dx = s * Math.cos(th), dy = u, dz = s * Math.sin(th);
    o[0] = q.c[0] + dx * q.r[0]; o[1] = q.c[1] + dy * q.r[1]; o[2] = q.c[2] + dz * q.r[2];
    const nx = dx / q.r[0], ny = dy / q.r[1], nz = dz / q.r[2], l = Math.hypot(nx, ny, nz);
    o[3] = nx / l; o[4] = ny / l; o[5] = nz / l;
  } else if (q.t === 1) {               // tapered tube
    const t = rnd(), ph = rnd() * TAU, c = Math.cos(ph), s = Math.sin(ph), r = q.ra + (q.rb - q.ra) * t;
    for (let k = 0; k < 3; k++) {
      const n = c * q.u[k] + s * q.v[k];
      o[k] = q.a[k] + q.ax[k] * t + n * r; o[3 + k] = n;
    }
  } else if (q.t === 2) {               // flat polygon, both faces
    let x, y;
    do { x = q.bb[0] + rnd() * (q.bb[2] - q.bb[0]); y = q.bb[1] + rnd() * (q.bb[3] - q.bb[1]); } while (!inPoly(q.poly, x, y));
    const s = rnd() < .5 ? -1 : 1;
    o[0] = x; o[1] = y; o[2] = q.z + s * .02; o[3] = 0; o[4] = 0; o[5] = s;
  } else {                              // polygon outline
    const d = rnd() * q.per;
    let i = 0;
    while (q.cum[i + 1] < d) i++;
    const A = q.poly[i], B = q.poly[(i + 1) % q.poly.length], f = (d - q.cum[i]) / (q.cum[i + 1] - q.cum[i]);
    o[0] = A[0] + (B[0] - A[0]) * f; o[1] = A[1] + (B[1] - A[1]) * f; o[2] = q.z + (rnd() < .5 ? -.03 : .03);
    o[3] = o[4] = o[5] = 0;
  }
}

function mk() {
  const prims = [];
  const api = {
    ell(c, r, col, o = {}) {
      const area = 12.57 * Math.pow((Math.pow(r[0] * r[1], 1.6) + Math.pow(r[0] * r[2], 1.6) + Math.pow(r[1] * r[2], 1.6)) / 3, 1 / 1.6);
      prims.push({ t: 0, c, r, col, hole: o.hole, free: !!o.free, solid: !o.free, w: (o.w || 1) * area });
      return api;
    },
    cap(a, b, ra, rb, col, o = {}) {
      const ax = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(ax[0], ax[1], ax[2]);
      const d = ax.map(v => v / L);
      let u = Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0];
      const ud = u[0] * d[0] + u[1] * d[1] + u[2] * d[2];
      u = [u[0] - d[0] * ud, u[1] - d[1] * ud, u[2] - d[2] * ud];
      const ul = Math.hypot(u[0], u[1], u[2]);
      u = u.map(v => v / ul);
      const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
      prims.push({ t: 1, a, ax, L, u, v, ra, rb, col, solid: true, w: (o.w || 1) * TAU * (ra + rb) / 2 * L });
      return api.ell(b, [rb, rb, rb], col, { w: o.w });
    },
    flat(poly, z, col, o = {}) {
      const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]);
      let area = 0;
      for (let i = 0; i < poly.length; i++) { const A = poly[i], B = poly[(i + 1) % poly.length]; area += A[0] * B[1] - B[0] * A[1]; }
      prims.push({ t: 2, poly, z, col, free: true, solid: false, bb: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], w: (o.w || 1) * Math.abs(area) });
      return api;
    },
    edge(poly, z, col, o = {}) {
      const cum = [0];
      for (let i = 0; i < poly.length; i++) { const A = poly[i], B = poly[(i + 1) % poly.length]; cum.push(cum[i] + Math.hypot(B[0] - A[0], B[1] - A[1])); }
      const per = cum[cum.length - 1];
      prims.push({ t: 3, poly, z, col, free: true, solid: false, cum, per, w: (o.w || 1) * per * .06 });
      return api;
    },
    build(n) {
      const P = new Float32Array(n * 3), Nn = new Float32Array(n * 3), C = new Float32Array(n * 3), o = new Float32Array(6);
      let tw = 0, k = 0;
      for (const q of prims) tw += q.w;
      for (const q of prims) {
        let want = Math.round(n * q.w / tw), tries = want * 25;
        while (want > 0 && tries-- > 0 && k < n) {
          sample(q, o);
          if (q.hole && q.hole(o)) continue;
          if (!q.free) {
            let hid = false;
            for (const z of prims) if (z !== q && z.solid && inside(z, o[0], o[1], o[2])) { hid = true; break; }
            if (hid) continue;
          }
          const col = typeof q.col === "function" ? q.col(o) : q.col, j = k * 3;
          P[j] = o[0]; P[j + 1] = o[1]; P[j + 2] = o[2];
          Nn[j] = o[3]; Nn[j + 1] = o[4]; Nn[j + 2] = o[5];
          C[j] = col[0]; C[j + 1] = col[1]; C[j + 2] = col[2];
          k++; want--;
        }
      }
      for (let i = k; i < n; i++) {           // top up by repeating points
        const s = (rnd() * k | 0) * 3, j = i * 3;
        for (let d = 0; d < 3; d++) { P[j + d] = P[s + d]; Nn[j + d] = Nn[s + d]; C[j + d] = C[s + d]; }
      }
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;   // fit into a box 2 units tall
      for (let j = 0; j < n * 3; j += 3) { x0 = Math.min(x0, P[j]); x1 = Math.max(x1, P[j]); y0 = Math.min(y0, P[j + 1]); y1 = Math.max(y1, P[j + 1]); }
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, s = Math.min(2 / (y1 - y0), 2.5 / (x1 - x0));
      for (let j = 0; j < n * 3; j += 3) { P[j] = (P[j] - cx) * s; P[j + 1] = (P[j + 1] - cy) * s; P[j + 2] *= s; }
      for (let i = n - 1; i > 0; i--) {       // shuffle so morphs scatter evenly
        const r = (rnd() * (i + 1) | 0) * 3, j = i * 3;
        for (const A of [P, Nn, C]) for (let d = 0; d < 3; d++) { const t = A[j + d]; A[j + d] = A[r + d]; A[r + d] = t; }
      }
      return { P, N: Nn, C, hw: (x1 - x0) / 2 * s };
    }
  };
  return api;
}

const EYES = {
  glow: { x: .17, y: .07, rx: .11, ry: .06, a: .38 },
  dark: { x: .17, y: .06, rx: .075, ry: .095, a: 0 },
  wide: { x: .18, y: .07, rx: .115, ry: .13, a: 0 }
};
function head(b, y, fur, eyes, mouth) {
  const E = EYES[eyes];
  const hole = p => {
    if (p[2] < .2) return false;
    const x = p[0], yy = p[1] - y;
    for (let s = -1; s <= 1; s += 2) {
      const dx = x - s * E.x, dy = yy - E.y, a = s * E.a, ca = Math.cos(a), sa = Math.sin(a);
      const u = dx * ca + dy * sa, v = -dx * sa + dy * ca;
      if ((u / E.rx) ** 2 + (v / E.ry) ** 2 < 1) return true;
    }
    if (mouth === "grin") return Math.abs(x) < .27 && Math.abs(yy - (-.3 + .95 * x * x)) < .028;
    if (mouth === "flat") return Math.abs(x) < .15 && Math.abs(yy + .27) < .02;
    return (x / .075) ** 2 + ((yy + .27) / .09) ** 2 < 1;
  };
  b.ell([0, y, 0], [.62, .56, .56], fur)
   .ell([-.68, y + .07, -.02], [.22, .25, .1], fur).ell([.68, y + .07, -.02], [.22, .25, .1], fur)
   .ell([-.7, y + .07, .05], [.12, .15, .06], BONE).ell([.7, y + .07, .05], [.12, .15, .06], BONE)
   .ell([0, y - .05, .2], [.47, .42, .44], BONE, { hole })
   .ell([0, y - .22, .5], [.3, .2, .22], BONE, { hole });
  for (let s = -1; s <= 1; s += 2) {
    if (eyes === "glow") b.ell([s * .17, y + .065, .57], [.045, .035, .02], GLOW, { free: true, w: 26 });
    if (eyes === "wide") b.ell([s * .18 + .045, y + .05, .56], [.035, .035, .02], BONE, { free: true, w: 30 });
  }
}
function knife(b, at, s, rot) {
  const c = Math.cos(rot), sn = Math.sin(rot);
  const tf = pts => pts.map(([x, y]) => [at[0] + (x * c - y * sn) * s, at[1] + (x * sn + y * c) * s]);
  const blade = tf([[-.1, .07], [.1, .07], [.13, .62], [.03, .96], [-.1, .7]]);
  const g = tf([[-.2, .03], [.2, .03]]);
  const col = p => ((-(p[0] - at[0]) * sn + (p[1] - at[1]) * c) / s > .58 + rnd() * .26 ? BLOOD : STEEL);
  b.flat(blade, at[2], col, { w: 9 }).edge(blade, at[2], col, { w: 2.4 })
   .cap([g[0][0], g[0][1], at[2]], [g[1][0], g[1][1], at[2]], .04 * s, .04 * s, GRIP, { w: 2 });
}

const makers = {
  question() {
    const b = mk(), col = () => (rnd() < .78 ? BONE : FUR), pts = [];
    for (let a = 200; a >= -40; a -= 30) pts.push([Math.cos(a * Math.PI / 180) * .5, .55 + Math.sin(a * Math.PI / 180) * .5, 0]);
    pts.push([.16, -.02, 0], [0, -.2, 0], [0, -.42, 0]);
    b.ell(pts[0], [.17, .17, .17], col);
    for (let i = 0; i < pts.length - 1; i++) b.cap(pts[i], pts[i + 1], .17, .17, col);
    b.ell([0, -.88, 0], [.2, .2, .2], col);
    return b.build(N);
  },

  monkey() {
    const b = mk(), F = FUR;
    head(b, 1.55, F, "glow", "grin");
    b.ell([0, .55, 0], [.56, .74, .44], F).ell([0, .5, .2], [.36, .5, .3], BONE)
     // left arm hangs
     .ell([-.5, 1, 0], [.17, .17, .17], F)
     .cap([-.5, 1, 0], [-.98, .3, .06], .16, .14, F).cap([-.98, .3, .06], [-1.02, -.5, .18], .14, .13, F)
     .ell([-1.03, -.64, .2], [.19, .22, .16], F)
     // right arm holds the knife up
     .ell([.5, 1.02, 0], [.17, .17, .17], F)
     .cap([.5, 1.02, 0], [1, .78, .12], .16, .14, F).cap([1, .78, .12], [1.24, 1.42, .26], .14, .13, F)
     .ell([1.25, 1.5, .28], [.19, .2, .17], F)
     // legs and feet
     .cap([-.26, .02, 0], [-.36, -.62, .05], .2, .16, F).cap([.26, .02, 0], [.36, -.62, .05], .2, .16, F)
     .ell([-.38, -.76, .14], [.2, .12, .28], F).ell([.38, -.76, .14], [.2, .12, .28], F);
    const T = [[0, .05, -.36], [.42, -.22, -.6], [.9, -.3, -.66], [1.3, -.12, -.56], [1.5, .22, -.46], [1.44, .52, -.4], [1.24, .6, -.38], [1.15, .44, -.38], [1.27, .33, -.38]];
    for (let i = 0; i < T.length - 1; i++) b.cap(T[i], T[i + 1], .078 - .004 * i, .074 - .004 * i, F, { w: 1.7 });
    knife(b, [1.25, 1.62, .28], 1, -.12);
    return b.build(N);
  },

  murderer() {
    const b = mk();
    head(b, 0, FUR, "glow", "grin");
    b.ell([1.2, -.42, .25], [.2, .22, .17], FUR);
    knife(b, [1.2, -.24, .25], 1.25, -.1);
    return Object.assign(b.build(N), { close: true });
  },

  sheriff() {
    const b = mk();
    head(b, 0, BROWN, "dark", "flat");
    const star = [];
    for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .07 : .16; star.push([Math.cos(a) * r, .78 + Math.sin(a) * r]); }
    b.ell([0, .4, 0], [.92, .06, .8], GOLD, { w: 1.3 })
     .ell([0, .6, 0], [.55, .44, .5], p => (p[1] < .52 ? GRIP : GOLD), { hole: p => p[2] > 0 && p[0] * p[0] + (p[1] - .78) ** 2 < .03 })
     .flat(star, .47, BONE, { w: 14 }).edge(star, .47, BONE, { w: 2 });
    return Object.assign(b.build(N), { close: true });
  },

  innocent() {
    const b = mk();
    head(b, 0, TEAL, "wide", "o");
    for (let s = -1; s <= 1; s += 2) {
      b.ell([s * 1.22, .02, .2], [.2, .26, .12], TEAL);
      for (let k = 0; k < 4; k++) b.cap([s * (1.08 + .09 * k), .2, .2], [s * (1.05 + .11 * k), .46 + (k === 1 || k === 2 ? .06 : 0), .2], .05, .042, TEAL, { w: 1.4 });
      b.cap([s * 1.05, 0, .2], [s * .93, .15, .2], .055, .045, TEAL, { w: 1.4 });
    }
    return Object.assign(b.build(N), { close: true });
  },

  dust() {
    const P = new Float32Array(N * 3), Nn = new Float32Array(N * 3), C = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const j = i * 3;
      P[j] = (rnd() * 2 - 1) * 3.2; P[j + 1] = (rnd() * 2 - 1) * 2.2; P[j + 2] = rnd() * 2.4 - 1.6;
      if (rnd() < .15) {
        const red = rnd() < .28, v = .3 + rnd() * .5;
        C[j] = (red ? 215 : 150) * v; C[j + 1] = (red ? 40 : 142) * v; C[j + 2] = (red ? 46 : 136) * v;
      }
    }
    return { P, N: Nn, C };
  }
};
const shapes = {};
const shape = name => shapes[name] || (shapes[name] = makers[name]());

/* ---------- state ---------- */
let loading = html.classList.contains("loading");
const stops = $$("[data-shape]");
let curName = loading ? "question" : "monkey", tgt = shape(curName);
const P = Float32Array.from(tgt.P), NR = Float32Array.from(tgt.N), C = new Float32Array(N * 3);
const K = new Float32Array(N), TW = new Float32Array(N), PH = new Float32Array(N);
for (let i = 0; i < N; i++) { K[i] = calm ? .5 : .035 + rnd() * .085; TW[i] = .72 + rnd() * .28; PH[i] = rnd() * TAU; }

let ox = W / 2, oy = H / 2, unit = Math.min(W, H) * .15, alpha = 1, ry = 0, rx = 0, spin = 0, spinEnd = 0;
let mx = 0, my = 0, pmx = 0, pmy = 0, last = performance.now();
if (matchMedia("(pointer: fine)").matches) addEventListener("pointermove", e => { pmx = e.clientX / W * 2 - 1; pmy = e.clientY / H * 2 - 1; }, { passive: true });

function pick() {
  if (loading) return { n: "question", x: .5, y: .4, s: .2 };
  const mid = H * .5, m = W < 1000;
  for (const el of stops) {
    const r = el.getBoundingClientRect();
    if (r.top <= mid && r.bottom > mid) {
      const d = el.dataset, y = +((m && d.ym) || d.y || .5), s = +((m && d.sm) || d.s || .4);
      // stacked layouts: dim the monkey as the copy scrolls up over it
      const a = el.firstElementChild ? Math.max(.12, Math.min(1, (el.firstElementChild.getBoundingClientRect().top - H * y) / (H * s * .8))) : 1;
      return { n: d.shape, x: +((m && d.xm) || d.x || .5), y, s, a: m || el.classList.contains("final") ? a : 1 };
    }
  }
  return { n: "dust", x: .5, y: .5, s: 0 };
}

const LX = -.45, LY = .55, LZ = .7, D = 5;
let stageSeen = false, lit = false;
const stage = $("#stage");

function frame(now) {
  requestAnimationFrame(frame);
  const t = now / 1000, dt = Math.min(.1, (now - last) / 1000), f = dt * 60;
  last = now;

  const st = pick();
  if (st.n !== curName) { curName = st.n; tgt = shape(curName); }
  const dusty = curName === "dust";
  let tUnit = dusty ? Math.max(W, H) * .3 : Math.min(H * st.s, W * st.s * 1.2);
  if (tgt.hw) tUnit = Math.min(tUnit, (Math.min(st.x, 1 - st.x) * W - 10) / tgt.hw);
  const e = calm ? 1 : 1 - Math.pow(.925, f), e2 = 1 - Math.pow(.93, f);
  ox += (W * st.x - ox) * e; oy += (H * st.y - oy) * e; unit += (tUnit - unit) * e;
  alpha += ((st.a === undefined ? 1 : st.a) - alpha) * e;

  if (loading) spin += dt * 1.1; else spin += (spinEnd - spin) * e2;
  mx += (pmx - mx) * e2; my += (pmy - my) * e2;
  const sway = calm ? .22 : Math.sin(t * .45) * .36;
  const tRy = dusty ? t * .015 : sway + mx * .45, tRx = dusty ? 0 : .05 + my * .13;
  ry += (tRy - ry) * e2; rx += (tRx - rx) * e2;
  const A = ry + spin, cy = Math.cos(A), sy = Math.sin(A), cx = Math.cos(rx), sx = Math.sin(rx);

  buf.fill(0);
  const TP = tgt.P, TN = tgt.N, TC = tgt.C, big = !dusty && unit >= (tgt.close ? 150 : 280), w = W, hMax = H - 3, wMax = W - 3;
  for (let i = 0, j = 0; i < N; i++, j += 3) {
    const k = Math.min(1, K[i] * f);
    const x = P[j] += (TP[j] - P[j]) * k, y = P[j + 1] += (TP[j + 1] - P[j + 1]) * k, z = P[j + 2] += (TP[j + 2] - P[j + 2]) * k;
    const r = C[j] += (TC[j] - C[j]) * k, g = C[j + 1] += (TC[j + 1] - C[j + 1]) * k, b = C[j + 2] += (TC[j + 2] - C[j + 2]) * k;
    const nx = NR[j] += (TN[j] - NR[j]) * k, ny = NR[j + 1] += (TN[j + 1] - NR[j + 1]) * k, nz = NR[j + 2] += (TN[j + 2] - NR[j + 2]) * k;
    if (r + g + b < 9) continue;
    const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
    const y1 = y * cx - z1 * sx, z2 = y * sx + z1 * cx;
    const nx1 = nx * cy + nz * sy, nz1 = -nx * sy + nz * cy;
    const ny1 = ny * cx - nz1 * sx, nz2 = ny * sx + nz1 * cx;
    if (nz2 < -.12) continue;
    const pz = D / (D - z2);
    const px = (ox + x1 * unit * pz) | 0, py = (oy - y1 * unit * pz) | 0;
    if (px < 0 || py < 0 || px >= wMax || py >= hMax) continue;
    let sh = (nx || ny || nz) ? .6 + .4 * Math.max(0, nx1 * LX + ny1 * LY + nz2 * LZ) : .95;
    sh *= alpha * TW[i] * (calm ? 1 : .86 + .14 * Math.sin(t * 5 + PH[i]));
    const col = 0xff000000 | ((b * sh) << 16) | ((g * sh) << 8) | (r * sh);
    const o = py * w + px;
    buf[o] = col; buf[o + 1] = col; buf[o + w] = col; buf[o + w + 1] = col;
    if (big) { buf[o + 2] = col; buf[o + w + 2] = col; const o2 = o + w + w; buf[o2] = col; buf[o2 + 1] = col; buf[o2 + 2] = col; }
  }
  ctx.putImageData(img, 0, 0);

  if (stageSeen && !lit && !calm) light(stage.clientWidth * (.5 + .4 * Math.sin(t * .7)), stage.clientHeight * .52);
}
requestAnimationFrame(frame);
setTimeout(() => { for (const n of ["monkey", "dust", "murderer", "sheriff", "innocent"]) shape(n); }, 400);

/* ---------- loader ---------- */
function finish() {
  if (!loading) return;
  loading = false;
  spinEnd = Math.ceil(spin / TAU) * TAU;
  html.classList.remove("loading");
  html.classList.add("ready");
}
if (loading) {
  const dealEl = $("#dealRole"), dealHead = $("#dealHead");
  let n = 0, delay = 70;
  (function shuffle() {                 // flick through the roles, slow down, land on yours
    if (!loading) return;
    if (delay > 330) {
      dealEl.textContent = mine[0];
      dealEl.style.color = mine[1];
      dealHead.textContent = "Your role";
      setTimeout(finish, 800);
      return;
    }
    dealEl.textContent = ROLES[n++ % 3][0];
    delay *= 1.22;
    setTimeout(shuffle, delay);
  })();
  $("#loader").addEventListener("click", finish);
  addEventListener("keydown", finish, { once: true });
  new MutationObserver(() => { if (!html.classList.contains("loading")) finish(); }).observe(html, { attributes: true, attributeFilter: ["class"] });
} else html.classList.add("ready");

/* ---------- nav: mark the section in view ---------- */
const links = $$(".nav .lnk");
const seen = new IntersectionObserver(es => {
  for (const en of es) if (en.isIntersecting) for (const a of links) a.setAttribute("aria-current", a.getAttribute("href") === "#" + en.target.id ? "true" : "false");
}, { rootMargin: "-45% 0px -50% 0px" });
for (const a of links) { const s = $(a.getAttribute("href")); if (s) seen.observe(s); }
const top = new IntersectionObserver(es => { if (es[0].isIntersecting) for (const a of links) a.setAttribute("aria-current", "false"); }, { rootMargin: "-45% 0px -50% 0px" });
top.observe($(".hero"));

/* ---------- roles: pick one and the monkey changes ---------- */
const rolesSec = $("#roles"), opts = $$(".opt", rolesSec);
let roleTimer = 0;
function setRole(i) {
  opts.forEach((o, k) => { o.classList.toggle("on", k === i); $("button", o).setAttribute("aria-expanded", String(k === i)); });
  rolesSec.dataset.shape = $("button", opts[i]).dataset.role;
}
function holdRole() { clearInterval(roleTimer); roleTimer = -1; }
opts.forEach((o, i) => $("button", o).addEventListener("click", () => { holdRole(); setRole(i); }));
rolesSec.addEventListener("focusin", holdRole);
if (!calm) new IntersectionObserver(es => {
  if (roleTimer === -1) return;
  if (es[0].isIntersecting) {
    if (!roleTimer) roleTimer = setInterval(() => setRole((opts.findIndex(o => o.classList.contains("on")) + 1) % opts.length), 4200);
  } else { clearInterval(roleTimer); roleTimer = 0; }
}, { threshold: .4 }).observe(rolesSec);

/* ==================================================================
   Line-up: seven monkeys in the dark, one of them has the knife.
=================================================================== */
const lineup = $("#lineup"), verdict = $("#verdict"), redeal = $("#redeal");
const FURS = ["#8f5c3b", "#b0703f", "#6c4a36", "#c08a5c", "#7d6b5e", "#9a6742", "#5d4435"];
const ORD = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh"];
let killer = 0, misses = 0, solved = false;

function monkeySVG(fur, bad) {
  const eye = bad ? "#ff2b33" : "#141414";
  return `<svg viewBox="0 0 120 190" aria-hidden="true">
    ${bad ? '<path d="M80 138 L90 132 L111 180 Z" fill="#d3dbe2"/><path d="M100 164 L111 180 L104 160 Z" fill="#e5262f"/>' : ""}
    <g fill="none" stroke="${fur}" stroke-width="13" stroke-linecap="round">
      <path d="M36 92 Q14 122 18 166"/>
      <path d="${bad ? "M84 92 Q106 114 88 140" : "M84 92 Q106 122 102 166"}"/>
      <path d="M48 146 L45 180"/><path d="M72 146 L75 180"/>
    </g>
    <circle cx="23" cy="42" r="13" fill="${fur}"/><circle cx="97" cy="42" r="13" fill="${fur}"/>
    <ellipse cx="60" cy="112" rx="29" ry="38" fill="${fur}"/><ellipse cx="60" cy="117" rx="17" ry="24" fill="#e9e1d4"/>
    <ellipse cx="60" cy="46" rx="36" ry="33" fill="${fur}"/><ellipse cx="60" cy="51" rx="25" ry="22" fill="#e9e1d4"/>
    <ellipse cx="50" cy="47" rx="4.5" ry="5.5" fill="${eye}"/><ellipse cx="70" cy="47" rx="4.5" ry="5.5" fill="${eye}"/>
    <path d="M51 61 Q60 ${bad ? 70 : 66} 69 61" fill="none" stroke="#141414" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`;
}
function deal() {
  killer = rnd() * 7 | 0; misses = 0; solved = false;
  stage.classList.remove("solved");
  const furs = FURS.map(f => [rnd(), f]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
  lineup.innerHTML = furs.map((f, i) =>
    `<button type="button" class="mk" data-i="${i}" aria-label="Monkey ${i + 1} of 7" style="--sc:${(.9 + rnd() * .12).toFixed(2)}">${monkeySVG(f, i === killer)}</button>`).join("");
  verdict.textContent = "Seven monkeys, one knife. Sweep your light over the line-up and pick the one you would shoot.";
  redeal.hidden = true;
}
function light(x, y) { stage.style.setProperty("--lx", x + "px"); stage.style.setProperty("--ly", y + "px"); }
function follow(e) { lit = true; const r = stage.getBoundingClientRect(); light(e.clientX - r.left, e.clientY - r.top); }

stage.addEventListener("pointermove", follow);
stage.addEventListener("pointerdown", follow);
stage.addEventListener("pointerleave", () => { lit = false; });
lineup.addEventListener("focusin", e => {
  const b = e.target.closest(".mk");
  if (!b) return;
  lit = true;
  const r = stage.getBoundingClientRect(), q = b.getBoundingClientRect();
  light(q.left - r.left + q.width / 2, q.top - r.top + q.height * .4);
});
lineup.addEventListener("click", e => {
  const b = e.target.closest(".mk");
  if (!b || solved || b.classList.contains("out")) return;
  const i = +b.dataset.i;
  if (i === killer) {
    solved = true;
    stage.classList.add("solved");
    b.classList.add("caught");
    verdict.textContent = misses
      ? `Got them. The ${ORD[i]} monkey from the left had the knife, and it cost ${misses} innocent ${misses === 1 ? "monkey" : "monkeys"} to find out.`
      : `Clean shot. The ${ORD[i]} monkey from the left had the knife behind its back.`;
    redeal.hidden = false;
  } else {
    misses++;
    b.classList.add("out");
    b.setAttribute("aria-disabled", "true");
    verdict.textContent = "That one was innocent. The knife is still in the room.";
  }
});
redeal.addEventListener("click", () => { deal(); lineup.firstElementChild.focus(); });
new IntersectionObserver(es => { stageSeen = es[0].isIntersecting; }).observe(stage);
deal();

})();
