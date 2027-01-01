// Trailer scene. Everything is a pure function of time: same frame number, same image.
// The graph is invented (seeded generator). No real project data is used.

// ---------- helpers ----------
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const ramp = (t, a, b) => clamp((t - a) / (b - a));
const smooth = (t, a, b) => { const k = ramp(t, a, b); return k * k * (3 - 2 * k); };
const outExpo = k => (k >= 1 ? 1 : 1 - Math.pow(2, -10 * k));
const inOut = k => (k < 0.5 ? 8 * k ** 4 : 1 - Math.pow(-2 * k + 2, 4) / 2);

export const DURATION = 32;
const T = { burst: 0.7, toN: 9.5, boom: 17.5, toSphere: 18.3, toEnd: 27.9 };

// ---------- invented graph ----------
const R = rng(77);
const gauss = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.28318 * R());
const COUNT = 2600, GROUPS = 16;
const nodes = [], edges = [];
{
  const centers = [];
  for (let g = 0; g < GROUPS; g++) {
    const a = g * 2.39996, y = 1 - (2 * (g + 0.5)) / GROUPS, r = Math.sqrt(1 - y * y);
    const d = 480 + 430 * R();
    centers.push([Math.cos(a) * r * d * 1.2, y * d * 0.75, Math.sin(a) * r * d * 1.2]);
  }
  const byGroup = Array.from({ length: GROUPS }, () => []);
  for (let i = 0; i < COUNT; i++) {
    const g = Math.floor(Math.pow(R(), 1.35) * GROUPS), c = centers[g], s = 120 + 9 * (GROUPS - g);
    const n = { i, g, deg: 0, a: [c[0] + gauss() * s, c[1] + gauss() * s, c[2] + gauss() * s],
      r1: R(), r2: R(), r3: R() };
    const mates = byGroup[g];
    if (mates.length) {
      // the min of two draws favours older nodes, which is what makes hubs
      const links = R() < 0.35 ? 2 : 1;
      for (let k = 0; k < links; k++) {
        const m = mates[Math.floor(Math.pow(R(), 2.6) * mates.length)];
        edges.push({ a: i, b: m.i, r: R() }); n.deg++; m.deg++;
      }
    }
    if (i > 50 && R() < 0.06) { const m = nodes[Math.floor(R() * i)]; edges.push({ a: i, b: m.i, r: R() }); n.deg++; m.deg++; }
    mates.push(n); nodes.push(n);
  }
  [...nodes].sort((p, q) => q.deg - p.deg).slice(0, Math.ceil(COUNT * 0.07)).forEach(n => (n.hub = true));
}

// ---------- layout N: same rules as n-template.html (rasterise, whole groups per bar) ----------
const CELL = 12;
{
  const dist = (px, py, [x1, y1, x2, y2]) => {
    const dx = x2 - x1, dy = y2 - y1, k = clamp(((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy));
    return Math.hypot(px - x1 - k * dx, py - y1 - k * dy);
  };
  let cells = [], cols = 12;
  for (; cells.length < COUNT * 1.03; cols += 2) {
    const W = cols / 2, H = Math.round(cols * 1.7) / 2, segs = [[-W, -H, -W, H], [-W, H, W, -H], [W, -H, W, H]];
    cells = [];
    for (let j = -H; j <= H; j++) for (let i = -W; i <= W; i++) {
      const d = segs.map(s => dist(i, j, s)), m = Math.min(...d);
      if (m <= (cols * 0.13) / 2) for (let k = 0; k < 2; k++) cells.push({ i, j, k, s: d.indexOf(m) });
    }
  }
  for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
  cells.length = COUNT;
  cells.sort((p, q) => p.s - q.s || p.j - q.j || p.i - q.i);
  [...nodes].sort((p, q) => p.g - q.g || p.r2 - q.r2).forEach((n, k) => {
    const c = cells[k];
    n.b = [c.i * CELL, c.j * CELL, (c.k - 0.5) * CELL];
  });
}

// ---------- layout sphere: two halves, whole groups per half ----------
const SPHERE = 430;
{
  const order = [...nodes].sort((p, q) => p.g - q.g || p.i - q.i);
  order.forEach((n, k) => {
    n.top = k < COUNT / 2;
    const half = COUNT / 2, h = k % half, y = (h + 0.5) / half, r = Math.sqrt(1 - y * y), a = h * 2.399963;
    n.c = [Math.cos(a) * r * SPHERE, (n.top ? y : -y) * SPHERE, Math.sin(a) * r * SPHERE];
  });
}
nodes.forEach(n => {
  const a = n.r1 * 6.28318, y = n.r2 * 2 - 1, r = Math.sqrt(1 - y * y);
  n.dir = [Math.cos(a) * r, y, Math.sin(a) * r];
});
const dust = Array.from({ length: 2600 }, () => [(R() - 0.5) * 5200, (R() - 0.5) * 3600, (R() - 0.5) * 5200, 0.25 + R() * 0.75]);

// ---------- motion ----------
function spherePos(n, t, out) {
  const spin = (t - 20) * (n.top ? 0.55 : -0.55), c = Math.cos(spin), s = Math.sin(spin);
  const gap = 26 + 120 * smooth(t, 22.6, 24.2);
  out[0] = n.c[0] * c - n.c[2] * s; out[1] = n.c[1] + (n.top ? gap : -gap); out[2] = n.c[0] * s + n.c[2] * c;
}
const tmp = [0, 0, 0];
function nodePos(n, t, out) {
  if (t < T.toN + 4) {
    // burst out of the single dot, then drift
    const k = outExpo(ramp(t, T.burst, T.burst + 2.2 + n.r3 * 0.8));
    const w = 16 * k;
    for (let d = 0; d < 3; d++) out[d] = n.a[d] * k + w * Math.sin(t * 0.7 + n.r1 * 40 + d * 2.1);
    // stream into the N, bottom to top, along a swirl
    const start = T.toN + 1.5 * (0.6 * (n.b[1] / 1200 + 0.5) + 0.4 * n.r2);
    const m = inOut(ramp(t, start, start + 1.9));
    if (m > 0) {
      const a = (1 - m) * m * 5, c = Math.cos(a), s = Math.sin(a);
      const x = lerp(out[0], n.b[0], m), y = lerp(out[1], n.b[1], m), z = lerp(out[2], n.b[2], m);
      out[0] = x * c - z * s; out[1] = y; out[2] = x * s + z * c;
    }
    return;
  }
  // N → implosion → explosion → sphere
  if (t < T.toEnd) {
    const squeeze = 1 - 0.14 * smooth(t, T.boom - 0.45, T.boom) ;
    const e = t > T.boom ? outExpo(ramp(t, T.boom, T.boom + 2.4)) : 0;
    const f = e * (350 + 1100 * n.r3);
    for (let d = 0; d < 3; d++) out[d] = n.b[d] * squeeze + n.dir[d] * f;
    const start = T.toSphere + 0.9 * n.r2;
    const m = inOut(ramp(t, start, start + 1.7));
    if (m > 0) { spherePos(n, t, tmp); for (let d = 0; d < 3; d++) out[d] = lerp(out[d], tmp[d], m); }
    return;
  }
  // sphere → N again for the close
  spherePos(n, t, out);
  const start = T.toEnd + 0.8 * n.r2, m = inOut(ramp(t, start, start + 1.5));
  const a = (1 - m) * m * 4, c = Math.cos(a), s = Math.sin(a);
  const x = lerp(out[0], n.b[0], m), y = lerp(out[1], n.b[1], m), z = lerp(out[2], n.b[2], m);
  out[0] = x * c - z * s; out[1] = y; out[2] = x * s + z * c;
}

// t, camera xyz, target xyz, roll, aperture
const KEYS = [
  [-1, 0, 0, 900, 0, 0, 0, 0, 0],
  [0, 0, 0, 560, 0, 0, 0, 0, 0],
  [0.7, 0, 0, 200, 0, 0, 0, 0.05, 0.3],
  [2.4, -60, 50, -80, -260, 60, -900, 0.22, 1],
  [4.4, -620, 130, -560, 200, -20, -500, -0.12, 1],
  [6.3, -150, -110, -1080, 250, 40, -100, 0.16, 1],
  [8.1, 800, 40, -720, 100, 0, 0, 0.08, 0.9],
  [9.8, 1150, 420, 640, 0, 0, 0, -0.12, 0.6],
  [11.6, 420, 260, 1420, 0, 0, 0, -0.06, 0.35],
  [13.2, -120, -50, 1060, 0, 0, 0, 0, 0.3],
  [14.1, -520, 330, 560, -160, 190, 0, 0.16, 0.5],
  [14.9, -330, 330, 250, -130, 130, 0, 0.26, 0.45],
  [15.9, 110, -130, 230, 190, -290, 0, 0.12, 0.45],
  [16.7, 480, -260, 720, 80, -40, 0, -0.1, 0.7],
  [17.5, 200, -40, 1150, 0, 0, 0, 0, 0.3],
  [18.3, -260, 60, 860, 0, 0, 0, 0.1, 0.8],
  [19.4, -980, 240, 160, 0, -60, 0, 0.16, 0.7],
  [20.4, -560, 720, -820, 0, -80, 0, 0.1, 0.5],
  [21.3, 480, 60, -600, 0, -70, 0, 0.05, 0.5],
  [22.2, 900, -330, 120, 0, -90, 0, 0.12, 0.5],
  [23.1, 420, 40, 980, 0, 0, 0, 0.06, 0.6],
  [24.3, 0, 0, 330, 0, 0, -200, 0, 0.9],
  [25.4, 0, 0, 90, 0, 0, -500, -0.05, 0.9],
  [27.9, 0, 0, -30, 0, 0, -600, 0.07, 0.9],
  [29.4, 300, 60, 1120, 480, 0, 0, 0.02, 0.4],
  [30.4, 560, 30, 1260, 640, 0, 0, 0, 0.25],
  [32, 760, 0, 1230, 650, 0, 0, 0, 0.25],
  [33, 860, 0, 1210, 650, 0, 0, 0, 0.25],
];
function camera(t) {
  let i = 1;
  while (i < KEYS.length - 3 && t >= KEYS[i + 1][0]) i++;
  const [p, a, b, q] = [KEYS[i - 1], KEYS[i], KEYS[i + 1], KEYS[i + 2]];
  const h = b[0] - a[0], k = clamp((t - a[0]) / h), k2 = k * k, k3 = k2 * k, v = [];
  for (let d = 1; d < 9; d++) {
    const m0 = ((b[d] - p[d]) / (b[0] - p[0])) * h, m1 = ((q[d] - a[d]) / (q[0] - a[0])) * h;
    v.push((2 * k3 - 3 * k2 + 1) * a[d] + (k3 - 2 * k2 + k) * m0 + (-2 * k3 + 3 * k2) * b[d] + (k3 - k2) * m1);
  }
  const shake = 26 * (Math.exp(-Math.max(0, t - T.burst) * 4) * (t > T.burst) + Math.exp(-Math.max(0, t - T.boom) * 4) * (t > T.boom)
    + 0.35 * Math.exp(-Math.max(0, t - 13.05) * 6) * (t > 13.05));
  v[0] += shake * Math.sin(t * 71); v[1] += shake * Math.sin(t * 83 + 1);
  return v;
}

// Projects everything. Writes dots as [x, y, radius, blur, r, g, b, alpha], sorted far → near.
const WHITE = [0.96, 0.94, 0.91], RED = [0.9, 0.05, 0.075];
const MAX = COUNT + dust.length + 700;
const P = new Float32Array(COUNT * 3), raw = new Float32Array(MAX * 8), depth = new Float32Array(MAX);
export const dots = new Float32Array(MAX * 8), lines = new Float32Array(edges.length * 8);
const index = Array.from({ length: MAX }, (_, i) => i);

export function project(t, W, H) {
  const [cx, cy, cz, tx, ty, tz, roll, aperture] = camera(t);
  let fx = tx - cx, fy = ty - cy, fz = tz - cz; const fl = Math.hypot(fx, fy, fz); fx /= fl; fy /= fl; fz /= fl;
  let rx = -fz, rz = fx; const rl = Math.hypot(rx, rz); rx /= rl; rz /= rl;
  let ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
  const c = Math.cos(roll), s = Math.sin(roll);
  const Rx = rx * c + ux * s, Ry = uy * s, Rz = rz * c + uz * s, Ux = ux * c - rx * s, Uy = uy * c, Uz = uz * c - rz * s;
  const F = H / 2 / Math.tan(Math.PI / 6), focus = clamp(fl, 220, 1500), px = H / 1080;
  const view = (x, y, z) => { x -= cx; y -= cy; z -= cz; return [x * Rx + y * Ry + z * Rz, x * Ux + y * Uy + z * Uz, x * fx + y * fy + z * fz]; };

  let n = 0;
  const put = (x, y, z, rad, col, alpha) => {
    const v = view(x, y, z); if (v[2] < 6 || alpha < 0.004) return;
    const k = F / v[2], sx = W / 2 + v[0] * k, sy = H / 2 + v[1] * k; let r = rad * k;
    const blur = Math.min(70 * px, aperture * 8 * px * Math.abs(v[2] - focus) / v[2] * (v[2] < focus ? 1 : 0.55));
    const m = r + blur; if (sx < -m || sx > W + m || sy < -m || sy > H + m) return;
    alpha *= smooth(v[2], 6, 45);
    const min = 0.75 * px; if (r < min) { alpha *= (r / min) ** 2; r = min; }
    raw.set([sx, sy, r, blur, col[0], col[1], col[2], alpha], n * 8); depth[n] = v[2]; n++;
  };

  const inTerminal = smooth(t, 24.4, 25.1) * (1 - smooth(t, 27.8, 28.4));
  const dim = 1 - 0.62 * inTerminal;
  const sphere = smooth(t, 18.9, 20.4) * (1 - smooth(t, 28.2, 29.3));
  const linked = smooth(t, 6, 8) * (1 - smooth(t, 10, 11.5));
  const born = ramp(t, T.burst, T.burst + 0.12), o = [0, 0, 0], col = [0, 0, 0];
  for (const q of nodes) {
    nodePos(q, t, o); P.set(o, q.i * 3);
    let red = q.hub ? 1 : 0;
    red = lerp(red, q.top ? 0 : 1, sphere);
    const beat = q.hub ? 0.5 + 0.5 * Math.sin(t * 7 + q.r1 * 6.28) : 0;
    const gain = dim * (red > 0.5 ? 1.15 + 0.5 * beat * (1 - sphere) : 0.98 + 0.25 * q.r3);
    for (let d = 0; d < 3; d++) col[d] = lerp(WHITE[d], RED[d], red) * gain;
    const shaped = smooth(t, 12, 13) * (1 - smooth(t, 17.5, 18)) + smooth(t, 28.5, 29.5);
    const size = 4.1 - 0.5 * shaped + 1.8 * (1 - smooth(t, 5.6, 7)) + (q.hub ? 0.8 : 0) + linked * (Math.min(11, Math.sqrt(q.deg) * 1.3) - 1.6);
    put(o[0], o[1], o[2], size, col, born);
  }
  if (t < T.burst + 0.15) put(0, 0, 0, 7 + 3 * Math.sin(t * 9) * ramp(t, 0, 0.3) + 14 * smooth(t, 0.5, T.burst), [1.5, 0.08, 0.12], 1 - ramp(t, T.burst, T.burst + 0.15));
  const da = smooth(t, T.burst, 2) * dim;
  for (const d of dust) put(d[0], d[1], d[2], 2.1, [0.42, 0.42, 0.44], da * d[3]);

  // connections grow out of one end, then light runs along them
  const E = smooth(t, 5.6, 6.2) * (1 - smooth(t, 10.2, 11.6)) + 0.18 * smooth(t, 13, 13.6) * (1 - smooth(t, 17.3, 17.5)) + 0.16 * smooth(t, 20, 21) * dim * (1 - smooth(t, 28, 28.6));
  let m = 0;
  if (E > 0.004) for (let i = 0; i < edges.length; i++) {
    const e = edges[i], g = t > 12 ? 1 : outExpo(ramp(t, 5.6 + e.r * 1.7, 6.6 + e.r * 1.7)); if (g <= 0) continue;
    const a = e.a * 3, b = e.b * 3, bx = lerp(P[a], P[b], g), by = lerp(P[a + 1], P[b + 1], g), bz = lerp(P[a + 2], P[b + 2], g);
    if (t > 5.6 && t < 11 && i % 6 === 0) {
      const k = (t * 0.9 + e.r * 9) % 1;
      put(lerp(P[a], bx, k), lerp(P[a + 1], by, k), lerp(P[a + 2], bz, k), 2.6, [1.9, 0.25, 0.25], E * Math.sin(k * 3.1416));
    }
    let u = view(P[a], P[a + 1], P[a + 2]), v = view(bx, by, bz);
    if (u[2] < 20 && v[2] < 20) continue;
    if (u[2] < 20 || v[2] < 20) { const k = (20 - u[2]) / (v[2] - u[2]), w = [lerp(u[0], v[0], k), lerp(u[1], v[1], k), 20]; if (u[2] < 20) u = w; else v = w; }
    const fade = z => E * 0.3 * clamp(500 / z, 0.16, 1.6);
    lines.set([W / 2 + u[0] * F / u[2], H / 2 + u[1] * F / u[2], W / 2 + v[0] * F / v[2], H / 2 + v[1] * F / v[2], fade(u[2]), fade(v[2]), 0.75 * px + 240 * px / (u[2] + 300), 0], m * 8); m++;
  }
  index.length = n; for (let i = 0; i < n; i++) index[i] = i;
  index.sort((a, b) => depth[b] - depth[a]);
  for (let i = 0; i < n; i++) { const a = index[i] * 8; for (let d = 0; d < 8; d++) dots[i * 8 + d] = raw[a + d]; }
  return { dots: n, lines: m };
}

export function look(t) {
  const hit = (a, k) => (t >= a ? Math.exp(-(t - a) * k) : 0);
  return {
    flash: 0.5 * hit(T.burst, 9) + 0.55 * hit(T.boom, 8) + 0.12 * hit(13.05, 7),
    split: 0.0012 + 0.011 * hit(T.burst, 3.5) + 0.012 * hit(T.boom, 3.5) + 0.003 * hit(13.05, 4),
    fade: 1 - smooth(t, 31.75, 32),
  };
}

// ---------- text: 5x7 dot font, drawn as dots ----------
const GLYPHS = {
  ' ': '0000000000', '$': '242A7F2A12', '-': '0808080808', '.': '0000606000', '/': '2010080402', '=': '1414141414', ',': '0080703000', ':': '0000140000', '>': '0041221408', _: '4040404040',
  A: '7C1211127C', B: '7F49494936', C: '3E41414122', D: '7F4141413E', E: '7F49494941', F: '7F09090901', G: '3E41415173', H: '7F0808087F', I: '00417F4100',
  J: '2040413F01', K: '7F08142241', L: '7F40404040', M: '7F021C027F', N: '7F0408107F', O: '3E4141413E', P: '7F09090906', Q: '3E4151215E', R: '7F09192946',
  S: '2649494932', T: '03017F0103', U: '3F4040403F', V: '1F2040201F', W: '3F4038403F', X: '6314081463', Y: '0304780403', Z: '6159494D43',
  a: '2054547840', b: '7F28444438', c: '3844444428', d: '384444287F', e: '3854545418', f: '00087E0902', g: '18A4A49C78', h: '7F08040478', i: '00447D4000',
  j: '2040403D00', k: '7F10284400', l: '00417F4000', m: '7C04780478', n: '7C08040478', o: '3844444438', p: 'FC18242418', q: '18242418FC', r: '7C08040408',
  s: '4854545424', t: '04043F4424', u: '3C4040207C', v: '1C2040201C', w: '3C4030403C', x: '4428102844', y: '4C9090907C', z: '4464544C44',
};
// at: [x, y] of the top edge in a 1920x1080 frame. align c|l. type: seconds per character
const TEXT = [
  { s: 'THIS IS YOUR CODE', in: 2.0, out: 4.0, p: 13, at: [960, 850] },
  { s: 'EVERY DOT, A FUNCTION OR CLASS', in: 4.3, out: 6.5, p: 9, at: [960, 870] },
  { s: 'EVERY LINE, A CONNECTION', in: 6.8, out: 9.0, p: 10, at: [960, 865] },
  { s: 'GIVE IT A SHAPE', in: 9.9, out: 12.0, p: 13, at: [960, 850] },
  { s: 'RED = MOST CONNECTED', in: 14.1, out: 16.5, p: 11, at: [960, 860], red: 3 },
  { s: 'OR A BALL', in: 20.2, out: 22.6, p: 13, at: [960, 850] },
  { s: '$ graphify . --code-only', in: 24.5, out: 27.9, p: 10, at: [150, 360], align: 'l', type: 0.024, red: 1 },
  { s: '$ node build-n.js graph.json', in: 25.3, out: 27.9, p: 10, at: [150, 500], align: 'l', type: 0.024, red: 1 },
  { s: '> open it: drag, zoom, hover', in: 26.3, out: 27.9, p: 10, at: [150, 640], align: 'l', type: 0.018, red: 1 },
  { s: 'NOTHING', in: 29.3, out: 40, p: 17, at: [800, 250], align: 'l' },
  { s: 'GRAPH VIZ', in: 29.5, out: 40, p: 17, at: [800, 405], align: 'l' },
  { s: 'github.com/ChichoXD/', in: 29.9, out: 40, p: 8.6, at: [800, 620], align: 'l', red: 0 },
  { s: 'nothing-graph-viz', in: 30.1, out: 40, p: 8.6, at: [800, 710], align: 'l', red: 0 },
  { s: 'unofficial fan project', in: 30.5, out: 40, p: 4.6, at: [800, 850], align: 'l', grey: true },
];
export function drawText(g, t, W, H) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.setTransform(W / 1920, 0, 0, H / 1080, 0, 0);
  // all shades first, so that no line darkens another
  for (const pass of [0, 1]) for (const l of TEXT) {
    if (t < l.in || t > l.out + 0.35) continue;
    const w = l.s.length * 6 * l.p - l.p, h = 7 * l.p, x0 = l.align === 'l' ? l.at[0] : l.at[0] - w / 2, y0 = l.at[1];
    const a = smooth(t, l.in, l.in + 0.3) * (1 - smooth(t, l.out, l.out + 0.3));
    if (!pass) {
    g.save(); g.translate(x0 + w / 2, y0 + h / 2); g.scale(w / 2 + 170, h / 2 + 95);
    const s = g.createRadialGradient(0, 0, 0, 0, 0, 1); s.addColorStop(0, `rgba(0,0,0,${0.8 * a})`); s.addColorStop(0.6, `rgba(0,0,0,${0.62 * a})`); s.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = s; g.fillRect(-1, -1, 2, 2); g.restore(); continue;
    }
    [...l.s].forEach((ch, i) => {
      const hex = GLYPHS[ch]; if (!hex) throw new Error('missing glyph ' + ch);
      g.fillStyle = i < (l.red || 0) ? '#ff2b33' : l.grey ? '#a8a6a2' : '#f5f0e8';
      for (let c = 0; c < 5; c++) {
        const bits = parseInt(hex.substr(c * 2, 2), 16), u = (i * 6 + c) / (l.s.length * 6);
        for (let r = 0; r < 8; r++) if ((bits >> r) & 1) {
          const t0 = l.type ? l.in + i * l.type : l.in + u * 0.35 + r * 0.012;
          const k = clamp((t - t0) / (l.type ? 0.05 : 0.16)) * (1 - clamp((t - l.out - u * 0.15) / 0.14)); if (k <= 0) continue;
          g.beginPath(); g.arc(x0 + (i * 6 + c + 0.5) * l.p, y0 + (r + 0.5) * l.p, l.p * 0.45 * k, 0, 6.2832); g.fill();
        }
      }
    });
    if (l.type && t < l.out) {
      const n = Math.min(l.s.length, Math.floor((t - l.in) / l.type));
      const last = !TEXT.some(o => o.type && o.in > l.in && t >= o.in);
      if (last && (n < l.s.length || Math.floor(t * 4) % 2 === 0)) { g.fillStyle = '#ff2b33'; g.fillRect(x0 + (n * 6 + 1) * l.p, y0, 4 * l.p, 7 * l.p); }
    }
  }
}
