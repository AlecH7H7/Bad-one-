'use strict';
/* NO EASY PASSES — animation for IE University video, 0:42 to 2:58.
   Every frame is a pure function of time t (seconds; t = 0 is 0:42 in the video).
   Edit CUE times below once the real voice recording is in, if a moment needs nudging. */

const W = 1920, H = 1080, FPS = 30, DUR = 136, VIDEO_START = 42;

// ---- The five colours (orange background + 4) ----
const C = { bg: '#F26C21', white: '#FFFFFF', black: '#16161A', blue: '#1C2E8C', yellow: '#FFD02B' };

// ---- Mini-me look. PLACEHOLDERS until we know Àlec's hair + kit colours (must be from the 5 colours). ----
const KIT = { skin: C.white, hair: C.black, shirt: C.blue, trim: C.yellow, shorts: C.white, socks: C.blue, boots: C.black };

// ---- Real photos: drop files in assets/ with these names. Until then a labelled placeholder shows. ----
const PHOTOS = {
  recording: { src: 'assets/recording.jpg', label: 'RECORDING PHOTO' },
  book:      { src: 'assets/el-nonno-cover.jpg', label: 'EL NONNO COVER' },
  game:      { src: 'assets/game-screenshot.jpg', label: 'GAME SCREENSHOT' },
  mural:     { src: 'assets/mural.jpg', label: 'MURAL PHOTO' },
};

const SCENES = [
  { a: 0,   b: 19,  name: '1 · The link to the question' },
  { a: 19,  b: 35,  name: '2 · The music' },
  { a: 35,  b: 50,  name: '3 · The book' },
  { a: 50,  b: 58,  name: '4 · The game' },
  { a: 58,  b: 68,  name: '5 · The graffiti' },
  { a: 68,  b: 98,  name: '6 · What it taught me' },
  { a: 98,  b: 124, name: '7 · Why IE' },
  { a: 124, b: 131, name: '8 · Mini-me comes back' },
  { a: 131, b: 136, name: '9 · Ending' },
];

let ctx;
const FONT = 'NEP';
const PI = Math.PI, TAU = PI * 2;

// ================= maths & easing =================
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const lerp = (a, b, k) => a + (b - a) * k;
const eOut = k => 1 - Math.pow(1 - k, 3);
const eIn = k => k * k * k;
const eIO = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const eSine = k => -(Math.cos(PI * k) - 1) / 2;
const eBack = k => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
const eBounce = k => {
  const n1 = 7.5625, d1 = 2.75;
  if (k < 1 / d1) return n1 * k * k;
  if (k < 2 / d1) return n1 * (k -= 1.5 / d1) * k + 0.75;
  if (k < 2.5 / d1) return n1 * (k -= 2.25 / d1) * k + 0.9375;
  return n1 * (k -= 2.625 / d1) * k + 0.984375;
};
const eElastic = k => (k === 0 ? 0 : k === 1 ? 1 : Math.pow(2, -10 * k) * Math.sin((k * 10 - 0.75) * (TAU / 3)) + 1);
// pop in with overshoot at a, shrink out ending at b
function env(t, a, b, din = 0.4, dout = 0.35) {
  if (t < a || t > b) return 0;
  return Math.min(eBack(seg(t, a, a + din)), 1 - eIn(seg(t, b - dout, b)));
}
function calmEnv(t, a, b, din = 0.7, dout = 0.45) {
  if (t < a || t > b) return 0;
  return Math.min(eOut(seg(t, a, a + din)), 1 - eIn(seg(t, b - dout, b)));
}
function kf(t, keys, ease = eIO) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const [t0, v0] = keys[i - 1], [t1, v1] = keys[i];
      return lerp(v0, v1, ease((t - t0) / (t1 - t0)));
    }
  }
  return keys[keys.length - 1][1];
}
function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let r = Math.imul(a ^ (a >>> 15), 1 | a);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
const blinking = (t, seed = 0) => ((t + seed * 1.37) % 3.3) < 0.11;
const talkMouth = (t, a, b) => (t > a && t < b ? 0.25 + 0.75 * Math.abs(Math.sin((t - a) * 13) * Math.sin((t - a) * 5.3 + 1)) : 0);

// ================= drawing primitives =================
function at(x, y, r, sx, sy, fn) {
  ctx.save(); ctx.translate(x, y); if (r) ctx.rotate(r);
  if (sx !== undefined) ctx.scale(sx, sy === undefined ? sx : sy);
  fn(); ctx.restore();
}
function rect(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x - w / 2, y - h / 2, w, h); }
function rectTL(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
function circ(x, y, r, c) { if (r <= 0) return; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
function poly(pts, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); ctx.fill(); }
function ngon(x, y, r, n, c, rot = 0) { const p = []; for (let i = 0; i < n; i++) { const a = rot + i * TAU / n; p.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); } poly(p, c); }
function star(x, y, r1, r2, n, c, rot = -PI / 2) { const p = []; for (let i = 0; i < n * 2; i++) { const a = rot + i * PI / n, r = i % 2 ? r2 : r1; p.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); } poly(p, c); }
function half(x, y, r, c, rot = 0) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, rot, rot + PI); ctx.closePath(); ctx.fill(); }
function ring(x, y, rx, ry, th, c) {
  if (rx <= 1) return; ctx.fillStyle = c; ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.ellipse(x, y, Math.max(0.1, rx - th), Math.max(0.1, ry - th * ry / rx * 1.4), 0, 0, TAU);
  ctx.fill('evenodd');
}
function bar(x1, y1, x2, y2, w, c) { const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy); at(x1, y1, Math.atan2(dy, dx), 1, 1, () => rectTL(0, -w / 2, L, w, c)); }
function line(pts, w, c) {
  if (pts.length < 2) return; ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke();
}
function text(str, x, y, size, c, k = 1, rot = 0, weight = 900, align = 'center', spacing = 0) {
  if (k <= 0.001) return;
  at(x, y, rot, k, k, () => {
    ctx.font = `${weight} ${size}px ${FONT}`; ctx.fillStyle = c; ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.letterSpacing = spacing + 'px'; ctx.fillText(str, 0, size * 0.04); ctx.letterSpacing = '0px';
  });
}
function textW(str, size, weight = 900) { ctx.font = `${weight} ${size}px ${FONT}`; return ctx.measureText(str).width; }
// generic little shape for particles
function shape(type, x, y, s, rot, c) {
  at(x, y, rot, 1, 1, () => {
    switch (type) {
      case 0: rect(0, 0, s, s, c); break;
      case 1: poly([[0, -s * 0.62], [s * 0.6, s * 0.45], [-s * 0.6, s * 0.45]], c); break;
      case 2: circ(0, 0, s * 0.5, c); break;
      case 3: ngon(0, 0, s * 0.55, 6, c); break;
      case 4: half(0, -s * 0.15, s * 0.55, c); break;
      case 5: rect(0, 0, s * 1.5, s * 0.55, c); break;
      default: star(0, 0, s * 0.62, s * 0.28, 5, c);
    }
  });
}

// ================= transitions: break apart -> fly -> rebuild =================
const TRANSITIONS = [
  { T: 19,     from: [1060, 760, 640, 320],  to: [880, 640, 1100, 480],  n: 48, seed: 11 },
  { T: 28.3,   from: [920, 700, 1000, 450],  to: [960, 960, 1600, 220],  n: 52, seed: 12, types: [0, 5] },
  { T: 35,     from: [960, 760, 1600, 500],  to: [900, 560, 800, 470],   n: 50, seed: 13 },
  { T: 45.35,  from: [1240, 640, 320, 660],  to: [960, 560, 340, 440],   n: 34, seed: 14, types: [0, 5] },
  { T: 58,     from: [1050, 560, 1500, 760], to: [960, 640, 1600, 600],  n: 54, seed: 15, types: [0, 5] },
  { T: 68,     from: [960, 640, 1600, 600],  to: [960, 430, 1400, 400],  n: 52, seed: 16 },
  { T: 79.9,   from: [960, 450, 1450, 450],  to: [1100, 820, 1150, 380], n: 46, seed: 17, types: [0, 5] },
  { T: 83.9,   from: [1100, 820, 1150, 380], to: [960, 560, 1500, 520],  n: 46, seed: 18, calm: true, types: [1, 0, 3] },
  { T: 98.9,   from: [960, 560, 1600, 520],  to: [960, 520, 1500, 340],  n: 56, seed: 19, types: [0, 5] },
  { T: 113.7,  from: [960, 744, 180, 180],   to: [960, 590, 170, 200],   n: 26, seed: 20 },
  { T: 124.05, from: [960, 470, 1600, 620],  to: [960, 1300, 2400, 120], n: 56, seed: 21, types: [0, 5, 1] },
];
function burst(t, tr) {
  const pre = tr.calm ? 0.6 : 0.45, post = tr.calm ? 0.75 : 0.55;
  if (t < tr.T - pre || t > tr.T + post) return;
  const R = rng(tr.seed * 7919);
  const cols = [C.white, C.yellow, C.blue, C.black];
  const types = tr.types || [0, 1, 2, 3, 4, 5, 6];
  const [fx, fy, fw, fh] = tr.from, [tx, ty, tw, th] = tr.to;
  for (let i = 0; i < tr.n; i++) {
    const sx = fx + (R() - 0.5) * fw, sy = fy + (R() - 0.5) * fh;
    const ex = tx + (R() - 0.5) * tw, ey = ty + (R() - 0.5) * th;
    const st = tr.T - pre + R() * 0.18, en = tr.T + post - R() * 0.18;
    const mx = (sx + ex) / 2 + (R() - 0.5) * 500, my = Math.min(sy, ey) - 120 - R() * 260;
    const size = 16 + R() * 26, spin = (R() - 0.5) * 10, type = types[Math.floor(R() * types.length)];
    const col = cols[Math.floor(R() * cols.length)];
    const k = seg(t, st, en); if (k <= 0 || k >= 1) continue;
    const e = tr.calm ? eSine(k) : eIO(k);
    const x = (1 - e) * (1 - e) * sx + 2 * (1 - e) * e * mx + e * e * ex;
    const y = (1 - e) * (1 - e) * sy + 2 * (1 - e) * e * my + e * e * ey;
    const sc = Math.min(1, Math.sin(PI * k) * 1.6);
    shape(type, x, y, size * sc, spin * e, col);
  }
}

// ================= photo frame (tilted white rectangle) =================
const IMG = {};
function loadImages() {
  return Promise.all(Object.entries(PHOTOS).map(([k, p]) => new Promise(res => {
    const im = new Image(); im.onload = () => { IMG[k] = im; res(); }; im.onerror = () => res(); im.src = p.src;
  })));
}
function photo(t, a, b, x, y, w, h, rot, key, seed = 1) {
  if (t < a || t > b + 0.6) return;
  const kin = eBack(seg(t, a, a + 0.45));
  const fold = eIn(seg(t, b - 0.32, b));
  if (fold < 1) {
    const r = lerp(-0.6, rot, kin) + fold * 0.5;
    at(x, y + (1 - eOut(seg(t, a, a + 0.4))) * 260, r, Math.max(0.001, kin * (1 - fold)), kin * (1 - fold * 0.3), () => {
      rect(0, 0, w + 40, h + 40, C.white);
      const im = IMG[key];
      if (im) {
        ctx.save(); ctx.beginPath(); ctx.rect(-w / 2, -h / 2, w, h); ctx.clip();
        const s = Math.max(w / im.width, h / im.height);
        ctx.drawImage(im, -im.width * s / 2, -im.height * s / 2, im.width * s, im.height * s);
        ctx.restore();
      } else {
        rect(0, 0, w, h, C.black);
        // simple camera icon from shapes + label (placeholder only)
        rect(0, -24, 110, 70, C.white); rect(-30, -64, 36, 14, C.white); circ(0, -24, 24, C.black); circ(0, -24, 12, C.white);
        text(PHOTOS[key].label, 0, 52, Math.min(34, w / 12), C.white, 1, 0, 800);
      }
    });
  }
  // fold back into shapes
  if (t > b - 0.08 && t < b + 0.6) {
    const R = rng(seed * 131 + 7);
    for (let i = 0; i < 18; i++) {
      const ang = R() * TAU, sp = 200 + R() * 420, s = 18 + R() * 22, ty = Math.floor(R() * 3) === 0 ? 0 : 1;
      const k = seg(t, b - 0.08, b + 0.55);
      const d = eOut(k) * sp;
      shape(ty, x + Math.cos(ang) * d * 1.4, y + Math.sin(ang) * d, s * (1 - eIn(k)), ang + k * 6, C.white);
    }
  }
}

// ================= football =================
function football(x, y, r, rot = 0, k = 1) {
  if (k <= 0.001) return;
  at(x, y, rot, k, k, () => {
    circ(0, 0, r, C.white);
    ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.clip();
    ngon(0, 0, r * 0.34, 6, C.black, PI / 6);
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6; ngon(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92, r * 0.3, 6, C.black, PI / 6); }
    ctx.restore();
  });
}

// ================= people (Mini-me + classmates) =================
const HEAD_C = { x: 0 }; // reused
function person(p) {
  const k = p.k === undefined ? 1 : p.k; if (k <= 0.001) return;
  const s = p.s || 1, P = Object.assign({}, KIT, p.kit || {});
  ctx.save(); ctx.translate(p.x, p.y); if (p.rot) ctx.rotate(p.rot);
  ctx.scale(s * k * (p.fx === undefined ? 1 : p.fx), s * k * (p.sy || 1));
  const sit = p.sit || 0, walk = p.walk || 0, ph = p.ph || 0, dir = p.dir || 0;
  const bob = -Math.abs(Math.sin(ph)) * 9 * walk;
  const hipY = lerp(-70, -28, sit) + bob;
  // legs
  for (const i of [-1, 1]) {
    let a = Math.sin(ph + (i > 0 ? 0 : PI)) * 0.5 * walk - i * lerp(0, 1.15, sit);
    if (p.legs) a += (i < 0 ? p.legs[0] : p.legs[1]) || 0;
    const L = lerp(60, 48, sit);
    ctx.save(); ctx.translate(i * 12, hipY); ctx.rotate(a);
    rectTL(-6.5, -4, 13, L * 0.55 + 4, P.skin);
    rectTL(-6.5, L * 0.5, 13, L * 0.5, P.socks);
    const fd = dir || i;
    poly([[-7 * fd, L - 4], [-7 * fd, L + 12], [18 * fd, L + 12]], P.boots);
    ctx.restore();
  }
  rectTL(-28, hipY - 22, 56, 30, P.shorts);
  const tt = hipY - 84 - (p.shrug || 0) * 5;
  // arms (drawn before torso when back view so they read behind? keep in front)
  const drawArm = (i) => {
    let a = (i < 0 ? p.aL : p.aR) || 0;
    a += Math.sin(ph + (i > 0 ? PI : 0)) * 0.45 * walk;
    ctx.save(); ctx.translate(i * 31, tt + 9); ctx.rotate(-i * a);
    rectTL(-6, -3, 12, 20, P.shirt); rectTL(-5.5, 15, 11, 42, P.skin); circ(0, 57, 7.5, P.skin);
    if (p.can && i === 1) {
      ctx.translate(0, 60); ctx.rotate(i * a);
      rect(0, -22, 22, 40, C.yellow); rect(0, -46, 12, 8, C.black); circ(0, -54, 6, C.black);
    }
    if (p.thumb && i === 1) { ctx.translate(0, 60); rect(-8, 0, 9, 22, P.skin); }
    ctx.restore();
  };
  rectTL(-27, tt, 54, 66, P.shirt);
  if (!p.back) { poly([[-10, tt], [10, tt], [0, tt + 13]], P.trim); rectTL(9, tt + 18, 11, 11, P.trim); }
  else { rectTL(-27, tt + 24, 54, 9, P.trim); }
  drawArm(-1); drawArm(1);
  // head
  ctx.save(); ctx.translate(0, tt - 36); ctx.rotate(p.headRot || 0);
  const round = p.headShape === 'circle';
  if (round) circ(0, 0, 35, P.skin); else rect(0, 0, 66, 66, P.skin);
  const style = p.hairStyle || 'mini';
  if (p.back) {
    if (round) { ctx.save(); ctx.beginPath(); ctx.arc(0, 0, 35, 0, TAU); ctx.clip(); rectTL(-40, -40, 80, 58, P.hair); ctx.restore(); }
    else rectTL(-35, -41, 70, 58, P.hair);
  } else {
    if (style === 'mini') { rectTL(-36, -41, 72, 20, P.hair); poly([[-8, -22], [36, -22], [36, -4]], P.hair); rectTL(-36, -22, 8, 12, P.hair); }
    else if (style === 'bowl') half(0, -12, 38, P.hair, PI);
    else if (style === 'bun') { half(0, -14, 36, P.hair, PI); circ(0, -52, 15, P.hair); }
    else if (style === 'spike') { for (let j = -1; j <= 1; j++) poly([[j * 22 - 14, -24], [j * 22 + 14, -24], [j * 22, -56]], P.hair); }
    else if (style === 'long') { half(0, -12, 38, P.hair, PI); rectTL(-40, -14, 14, 52, P.hair); rectTL(26, -14, 14, 52, P.hair); }
    // face
    const eyeC = P.skin === C.black ? C.white : C.black;
    const ex = p.ex || 0, ey = p.ey || 0;
    for (const i of [-1, 1]) {
      const X = i * 14 + ex, Y = 2 + ey;
      if (p.eyes === 'closed') { bar(X - 7, Y - 4 * i * 0, X + 7, Y + 3, 4, eyeC); }
      else if (p.blink) rect(X, Y, 15, 3.5, eyeC);
      else if (p.eyes === 'wide') { circ(X, Y, 9, eyeC); circ(X + 2, Y - 2, 3, P.skin); }
      else circ(X, Y, 5.5, eyeC);
    }
    const m = p.mouth || 0;
    ctx.fillStyle = eyeC;
    if (m > 0.05) { ctx.beginPath(); ctx.ellipse(ex * 0.5, 20 + ey * 0.4, 9, 2 + 10 * m, 0, 0, TAU); ctx.fill(); }
    else if (p.frown) { ctx.beginPath(); ctx.arc(ex * 0.5, 26, 8, PI, TAU); ctx.closePath(); ctx.fill(); }
    else if (p.oMouth) circ(ex * 0.5, 22, 5, eyeC);
    else { ctx.beginPath(); ctx.arc(ex * 0.5, 17 + ey * 0.4, 9, 0, PI); ctx.closePath(); ctx.fill(); }
  }
  ctx.restore();
  // speech bubble (no text)
  if (p.bubble > 0.01) {
    const bk = p.bubble * (1 + 0.06 * Math.sin((p.t || 0) * 18));
    const bc = p.bubbleC || C.white; at(78, tt - 78, 0, bk, bk, () => { circ(0, 0, 30, bc); poly([[-22, 14], [-6, 22], [-40, 40]], bc); });
  }
  if (p.sweat > 0.01) at(44, tt - 60 + (p.sweatY || 0), 0, p.sweat, p.sweat, () => { circ(0, 8, 8, C.blue); poly([[-7, 5], [7, 5], [0, -12]], C.blue); });
  ctx.restore();
}
// world position of the right hand (for spray)
function handPos(x, y, s, aR) {
  const tt = -154, sx = x + 31 * s, sy = y + (tt + 9) * s;
  const r = -aR; return [sx - Math.sin(r) * 60 * s, sy + Math.cos(r) * 60 * s];
}

// ================= SCENE 1 · Comfort zone =================
function s1(t) {
  if (t > 19.1) return;
  const OUT = 1 - eIn(seg(t, 18.5, 18.95));
  const RC = { x: 820, y: 850 };
  const shr = lerp(1, 0.3, eIO(seg(t, 13.3, 14.4)));
  const rk = eBack(seg(t, 0.1, 0.6)) * OUT;
  // ring + label
  ring(RC.x, RC.y, 300 * rk * shr, 80 * rk * shr, 20 * shr, C.white);
  const lk = eBack(seg(t, 1.5, 1.9)) * OUT;
  if (lk > 0) {
    const ly = RC.y - 285 * shr, s = lk * shr;
    at(RC.x, ly, -0.035, s, s, () => { const w = textW('COMFORT ZONE', 78) + 60; rect(0, 0, w, 112, C.black); text('COMFORT ZONE', 0, 0, 78, C.white); });
  }
  // football: flies in from the left (continuing the garden shot), bounces, rests in the zone
  let bx, by, brot;
  if (t < 0.9) { const u = t / 0.9; bx = lerp(-90, 560, u); by = 380 - 200 * u + 634 * u * u; }
  else if (t < 1.45) { const u = seg(t, 0.9, 1.45); bx = lerp(560, 660, u); by = 814 - 150 * Math.sin(PI * u); }
  else if (t < 1.8) { const u = seg(t, 1.45, 1.8); bx = lerp(660, 700, u); by = 814 - 48 * Math.sin(PI * u); }
  else { bx = 700 + 8 * eOut(seg(t, 1.8, 2.3)); by = 814; }
  brot = bx / 36;
  const bsx = RC.x + (bx - RC.x) * shr, bsy = RC.y + (by + 36 - RC.y) * shr - 36 * shr;
  football(bsx, bsy, 36 * shr, brot, t < 0.9 ? 1 : OUT);
  // mirror ("understanding of myself")
  const mk = env(t, 7.55, 11.5);
  if (mk > 0) at(330, 700, (1 - mk) * 0.6, mk, mk, () => {
    poly([[-50, 150], [50, 150], [0, 90]], C.black);
    rect(0, 0, 140, 200, C.yellow); rect(0, 0, 112, 172, C.blue);
    bar(-40, 40, 10, -50, 12, C.white); bar(-20, 70, 30, -20, 7, C.white);
    // tiny reflection of Mini-me's head
    rect(12, 18, 40, 40, KIT.skin); rectTL(-9, -6, 42, 12, KIT.hair); circ(4, 20, 3.5, C.black); circ(20, 20, 3.5, C.black);
  });
  // globe ("the world around me")
  const gk = env(t, 9.15, 11.6);
  if (gk > 0) at(1360, 600, (1 - gk) * -0.6, gk, gk, () => {
    rect(0, 150, 14, 80, C.black); rect(0, 190, 120, 16, C.black);
    circ(0, 0, 100, C.blue);
    ctx.save(); ctx.beginPath(); ctx.arc(0, 0, 100, 0, TAU); ctx.clip();
    const off = (t * 70) % 400;
    for (const [bx0, by0, s0] of [[-150, -30, 70], [-20, 40, 55], [90, -50, 60], [190, 30, 50], [-260, 50, 45], [250, -40, 45]]) {
      const X = ((bx0 + off + 600) % 600) - 300;
      poly([[X - s0, by0 + s0 * 0.6], [X + s0, by0 + s0 * 0.6], [X, by0 - s0 * 0.8]], C.yellow);
    }
    ctx.restore();
  });
  // Mini-me
  const mk2 = eBack(seg(t, 0.45, 0.85)) * OUT;
  const sit = 1 - eIO(seg(t, 11.6, 12.1));
  const wk = seg(t, 12.15, 13.75);
  const x = lerp(820, 1320, wk);
  const hop = Math.sin(PI * seg(t, 12.85, 13.3)) * 70;
  const walking = t > 12.15 && t < 13.75;
  let ex = 0;
  if (t > 2 && t < 6) ex = -4; if (t > 7.8 && t < 9.4) ex = -5; if (t > 9.5 && t < 11.4) ex = 5; if (walking) ex = 4;
  let aL = 0, aR = 0, legs = null;
  if (t > 15.2) { const a = eBack(seg(t, 15.2, 15.5)); aL = aR = 1.25 * a; }
  if (t > 17.7) { const a = eBack(seg(t, 17.7, 18.0)); aL = aR = lerp(1.25, 2.7, a); }
  if (hop > 1) legs = [0.5, -0.5];
  person({ x, y: 850 - hop, k: mk2, sit, walk: walking ? 1 : 0, ph: t * 11, ex, ey: (t > 7.8 && t < 11.4) ? -2 : 0, aL, aR, legs, blink: blinking(t), t });
  // four arrows ("I've kept choosing things that take me out of it")
  const angs = [-155, -110, -62, -18].map(d => d * PI / 180), cols = [C.white, C.yellow, C.blue, C.black];
  for (let i = 0; i < 4; i++) {
    const g = eBack(seg(t, 15.3 + i * 0.1, 15.65 + i * 0.1)) * OUT; if (g <= 0) continue;
    const ang = angs[i] + Math.sin(t * 3 + i) * 0.03;
    const d0 = 120 + 2000 * eIn(seg(t, 17.95 + i * 0.06, 18.5 + i * 0.06));
    const L = 230 * g;
    at(1320, 740, ang, 1, 1, () => { rectTL(d0, -11, L, 22, cols[i]); poly([[d0 + L - 4, -30 * g], [d0 + L + 46 * g, 0], [d0 + L - 4, 30 * g]], cols[i]); });
  }
}

// ================= SCENE 2 · Music =================
function s2(t) {
  if (t < 18.9 || t > 35.1) return;
  // --- part A: laptop, mic, Mini-me (19 – 28.3)
  if (t < 28.35) {
    const OUT = 1 - eIn(seg(t, 27.95, 28.3));
    const IN = (a) => eBack(seg(t, a, a + 0.4)) * OUT;
    // desk
    const dk = IN(19.05);
    if (dk > 0) { at(720, 700, 0, 1, dk, () => { rect(0, 0, 680, 24, C.blue); rectTL(-310, 12, 20, 250, C.blue); rectTL(290, 12, 20, 250, C.blue); }); }
    // laptop base slides in, screen flips up from the hinge
    const lb = eOut(seg(t, 19.15, 19.5));
    if (lb > 0 && OUT > 0) at(lerp(-300, 720, lb), 678, 0, OUT, OUT, () => rect(0, 0, 480, 20, C.white));
    const scr = eBack(seg(t, 19.45, 19.9)) * OUT;
    if (scr > 0) at(720, 668, 0, OUT, scr, () => {
      rect(0, -135, 420, 270, C.black); rect(0, -135, 386, 236, C.blue);
      if (t < 22.6 && ((t * 2) % 1) < 0.5) rect(-160, -60, 14, 34, C.white); // blinking cursor
      // equaliser bars
      for (let i = 0; i < 9; i++) {
        const g = eBack(seg(t, 22.55 + i * 0.03, 22.85 + i * 0.03)); if (g <= 0) continue;
        let h = 30 + 150 * Math.abs(Math.sin(t * (5 + i * 0.7) + i * 1.3));
        let r = 0;
        const bad = eBack(seg(t, 27.25, 27.5));
        if (t > 27.25) { const R = rng(400 + i); h = lerp(h, 40 + R() * 140, bad); r = (R() - 0.5) * 0.8 * bad + Math.sin(t * 9 + i) * 0.04; }
        const X = -174 + i * 40 + 14;
        at(X, -30, r, 1, 1, () => rectTL(-14, -h * g, 28, h * g, i % 3 === 1 ? C.yellow : C.white));
      }
    });
    // big note shape — falls over on "terrible"
    const nk = env(t, 22.65, 28.3);
    if (nk > 0) {
      const fall = eBounce(seg(t, 27.3, 27.9));
      const beat = t < 27.3 ? Math.abs(Math.sin(t * PI / 0.625)) * 12 : 0;
      at(700, 330 - beat + fall * 30, fall * PI / 2, nk, nk, () => { circ(-24, 40, 32, C.yellow); rectTL(-2, -90, 12, 132, C.yellow); poly([[10, -90], [60, -55], [10, -40]], C.yellow); });
    }
    // microphone on "recording in my room"
    const mc = IN(24.0);
    if (mc > 0) {
      at(1330, 960, 0, mc, mc, () => { poly([[-60, 0], [60, 0], [0, -34]], C.black); rect(0, -120, 12, 230, C.black); });
      const bk = IN(24.15);
      if (bk > 0) at(1222, 790, -0.15, bk, bk, () => {
        bar(20, -5, 112, -32, 10, C.black);
        rect(0, 0, 70, 46, C.black); half(-35, 0, 23, C.black, PI / 2); for (let j = 0; j < 3; j++) rect(-22 + j * 16, 0, 5, 32, C.white);
      });
    }
    // Mini-me
    const mk = IN(19.55);
    const shrug = (t > 20.0 && t < 21.2) ? eBack(seg(t, 20.0, 20.25)) * (1 - eIn(seg(t, 20.9, 21.2))) : 0;
    const groove = (t > 22.6 && t < 27.25) ? Math.abs(Math.sin(t * PI / 0.625)) : 0;
    const singing = t > 24.6 && t < 26.1;
    const cringe = t > 27.3 && t < 28.3;
    person({
      x: 1120, y: 960 - groove * 8, k: mk, aL: shrug * 1.2, aR: singing ? 0.5 : shrug * 1.2, shrug, headRot: shrug * 0.12 + (singing ? Math.sin(t * 5) * 0.06 : 0),
      mouth: singing ? 0.4 + 0.6 * Math.abs(Math.sin(t * 6)) : 0, eyes: cringe ? 'closed' : (singing ? 'closed' : null), frown: cringe,
      sy: cringe ? 0.9 : 1, blink: blinking(t, 1), ex: (t > 21.3 && t < 24) ? -4 : 2, sweat: cringe ? eBack(seg(t, 27.35, 27.6)) : 0, t,
    });
    // little notes float out while singing
    for (let j = 0; j < 5; j++) {
      const st = 24.7 + j * 0.28, u = seg(t, st, st + 1.3); if (u <= 0 || u >= 1 || t > 27.3) continue;
      const nx = 1140 + Math.sin(u * 6 + j) * 30 + u * 60, ny = 770 - u * 260, s = Math.sin(PI * u) * 0.8;
      at(nx, ny, 0.2, s, s, () => { circ(-8, 14, 12, j % 2 ? C.white : C.yellow); rectTL(0, -28, 6, 44, j % 2 ? C.white : C.yellow); });
    }
  }
  // --- part B: big bars in rhythm, photo, numbers, then 3 s of beat (28.3 – 35)
  if (t > 28.3) {
    const OUT = 1 - eIn(seg(t, 34.55, 34.95));
    const beatT = 0.5, n = 20, bw = 58, gap = 22, x0 = 960 - (n * bw + (n - 1) * gap) / 2;
    const pulse = Math.exp(-((t % beatT) / beatT) * 2.2);
    const Hm = lerp(230, 640, eIO(seg(t, 32.0, 32.6)));
    const beatN = Math.floor(t / beatT);
    for (let i = 0; i < n; i++) {
      const g = eBack(seg(t, 28.35 + i * 0.02, 28.7 + i * 0.02)) * OUT; if (g <= 0) continue;
      const v = 0.45 + 0.55 * Math.abs(Math.sin(i * 1.3 + beatN * 1.9));
      const h = Hm * (0.28 + 0.72 * pulse * v) * g;
      rectTL(x0 + i * (bw + gap), 1080 - h, bw, h + 2, [C.white, C.yellow, C.blue][i % 3]);
    }
    photo(t, 28.55, 31.3, 620, 410, 600, 380, -0.07, 'recording', 2);
    const n1 = env(t, 29.5, 32.3), n2 = env(t, 30.75, 32.3);
    text('34', 1400, 270, 230, C.black, n1, -0.04);
    text('SONGS', 1400, 420, 96, C.white, env(t, 29.65, 32.3), -0.04);
    text('2', 1400, 600, 230, C.black, n2, 0.03);
    text('PUBLISHED', 1400, 745, 84, C.white, env(t, 30.9, 32.3), 0.03);
  }
}

// ================= SCENE 3 · The book =================
const SCRIBBLE = (() => { const R = rng(99), p = []; for (let i = 0; i <= 44; i++) p.push([620 + i * 13 + (R() - 0.5) * 30, 470 + (R() - 0.5) * 120 + Math.sin(i * 1.7) * 40]); return p; })();
const STACK = (() => { const R = rng(55), cols = [C.blue, C.white, C.black, C.yellow, C.white, C.blue, C.yellow, C.black, C.white, C.blue, C.black, C.white]; return cols.map((c, i) => ({ c, w: 230 + R() * 70, dx: (R() - 0.5) * 26, r: (R() - 0.5) * 0.05, i })); })();
function s3(t) {
  if (t < 34.9 || t > 50.2) return;
  // paper + pencil
  const pk = env(t, 35.05, 39.3);
  if (pk > 0) {
    at(900, 560, -0.03, pk, pk, () => rect(0, 0, 780, 470, C.white));
    const prog = seg(t, 35.5, 36.8), nPts = Math.floor(prog * (SCRIBBLE.length - 1)) + 1;
    const pts = SCRIBBLE.slice(0, nPts);
    if (prog > 0) { ctx.save(); ctx.translate(900, 560); ctx.scale(pk, pk); ctx.translate(-900, -560); line(pts, 9, C.black); ctx.restore(); }
    const tip = pts[pts.length - 1];
    const broken = t > 36.8;
    const jolt = broken ? Math.sin(seg(t, 36.8, 37.2) * PI * 4) * 0.08 * (1 - seg(t, 36.8, 37.2)) : 0;
    const droop = broken ? eOut(seg(t, 37.0, 37.8)) * 0.35 : 0;
    const asm = eOut(seg(t, 35.05, 35.45));
    at(tip[0], tip[1] - (broken ? 30 * eOut(seg(t, 36.8, 37.0)) : 0), -0.75 + jolt + droop, pk, pk, () => {
      // pencil points down-left: tip at origin, body to the upper right
      if (!broken) poly([[0, 0], [24, -14], [24, 14]].map(([a, b]) => [a + 0, b]), C.black);
      poly([[18, -14], [80, -28], [80, 28], [18, 14]], C.bg);
      rectTL(80 + (1 - asm) * 200, -28, 300, 56, C.yellow);
      rectTL(380 + (1 - asm) * 360, -28, 16, 56, C.black);
      rectTL(396 + (1 - asm) * 480, -28, 52, 56, C.blue);
    });
    if (broken) { const u = seg(t, 36.8, 37.6); at(tip[0] - 10 + u * 40, tip[1] + 600 * u * u, u * 9, pk, pk, () => poly([[0, 0], [24, -14], [24, 14]], C.black)); }
  }
  // tall stack of books + medal
  const SOUT = 1 - eIn(seg(t, 45.0, 45.35));
  if (t > 39.6 && SOUT > 0) {
    let topY = 960;
    for (const b of STACK) {
      const land = 39.7 + b.i * 0.065, u = seg(t, land, land + 0.22);
      if (u <= 0) break;
      const y = 960 - b.i * 50 - 25, yy = lerp(-200, y, eBack(u));
      const wob = t > 44.6 ? Math.sin(t * 9) * 0.01 * b.i : 0;
      at(1240 + b.dx + wob * b.i * 30, yy, b.r + wob, SOUT, SOUT, () => { rect(0, 0, b.w, 48, b.c); rect(b.w / 2 - 22, 0, 10, 36, b.c === C.white ? C.blue : C.white); });
      topY = y - 25;
    }
    const mu = seg(t, 40.3, 40.95);
    if (mu > 0) {
      const my = lerp(-200, 960 - 12 * 50 - 62, eBounce(mu));
      at(1240, my, Math.sin(t * 2) * 0.05, SOUT, SOUT, () => {
        poly([[-44, -110], [-14, -110], [12, -40], [-12, -40]], C.blue); poly([[44, -110], [14, -110], [-12, -40], [12, -40]], C.blue);
        circ(0, 0, 58, C.yellow); star(0, 2, 30, 13, 5, C.white);
      });
      for (let j = 0; j < 4; j++) { const st = 41.0 + j * 0.35, u = seg(t, st, st + 0.5); if (u > 0 && u < 1) star(1240 + [-90, 80, -60, 95][j], 960 - 675 + [-60, -20, 40, 50][j], 18 * Math.sin(PI * u), 6 * Math.sin(PI * u), 4, C.white, u * 2); }
    }
  }
  // the book: pages fly in and stack, cover slams on, opens to the real cover
  const BOUT = 1 - eIn(seg(t, 49.8, 50.1));
  if (t > 45.3 && BOUT > 0) {
    const R = rng(777);
    for (let j = 0; j < 14; j++) {
      const ang = R() * TAU, dist = 1300 + R() * 300, rot0 = (R() - 0.5) * 6, st = 45.35 + j * 0.065;
      const u = seg(t, st, st + 0.42); if (u <= 0) continue;
      const e = eOut(u);
      at(lerp(960 + Math.cos(ang) * dist, 968, e), lerp(560 + Math.sin(ang) * dist, 566 - j * 0.6, e), rot0 * (1 - e), BOUT, BOUT, () => rect(0, 0, 330, 430, C.white));
    }
    const cu = seg(t, 46.4, 46.65);
    if (cu > 0) {
      const slam = lerp(1.6, 1, eIn(cu));
      const open = eIO(seg(t, 47.25, 47.65)) * (1 - eIO(seg(t, 49.35, 49.7)));
      at(960, 560, 0, slam * BOUT, slam * BOUT, () => {
        // cover hinged at the spine (left edge)
        ctx.save(); ctx.translate(-165, 0); ctx.scale(1 - open * 1.15, 1);
        rectTL(0, -215, 330, 430, C.blue); rectTL(0, -215, 24, 430, C.black);
        if (open < 0.5) { rect(165, -60, 180, 14, C.yellow); rect(165, -30, 120, 10, C.white); }
        ctx.restore();
      });
    }
    photo(t, 47.5, 49.55, 960, 520, 420, 580, 0.05, 'book', 3);
  }
  // Mini-me (same size as always — the stack is what's huge)
  const mk = env(t, 38.95, 49.95);
  if (mk > 0) {
    const x = kf(t, [[45.3, 900], [46.2, 1330]]);
    const walking = t > 45.3 && t < 46.2;
    const lookUp = t > 40.3 && t < 43.9;
    const shrug = (t > 43.9 && t < 45.1) ? eBack(seg(t, 43.9, 44.15)) * (1 - eIn(seg(t, 44.8, 45.1))) : 0;
    const proud = t > 46.8 ? eBack(seg(t, 46.8, 47.1)) : 0;
    person({ x, y: 960, k: mk, walk: walking ? 1 : 0, ph: t * 11, ey: lookUp ? -5 : 0, ex: lookUp ? 5 : (walking ? 4 : (t > 47.6 ? -4 : 0)), headRot: lookUp ? -0.12 : shrug * 0.12,
      aL: shrug * 1.2, aR: shrug * 1.2 + proud * 2.4, shrug, thumb: proud > 0.5, blink: blinking(t, 2), sweat: shrug, t });
  }
}

// ================= SCENE 4 · The game =================
const GAME = (() => {
  const cols = 19, rows = 11, g = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let col = C.blue;
    if (r === 8) col = C.yellow; if (r > 8) col = C.bg;
    const set = (cc, rr, v) => { if (c === cc && r === rr) col = v; };
    [[2, 1], [3, 1], [4, 1], [3, 0], [11, 2], [12, 2], [13, 2], [12, 1]].forEach(([a, b]) => set(a, b, C.white));
    [[16, 1], [17, 1], [16, 2], [17, 2]].forEach(([a, b]) => set(a, b, C.yellow));
    [[9, 5], [10, 5], [11, 5], [15, 6], [15, 7]].forEach(([a, b]) => set(a, b, C.black));
    set(10, 3, C.yellow);
    [[14, 4], [15, 4], [16, 4], [14, 5], [15, 5], [16, 5]].forEach(([a, b]) => set(a, b, C.white));
    g.push({ c, r, col });
  }
  const R = rng(4242), perm = g.map((_, i) => i);
  for (let i = perm.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  g.forEach((cell, i) => { cell.wrong = perm[i]; cell.sx = 960 + (R() - 0.5) * 320; cell.sy = 560 + (R() - 0.5) * 420; cell.d = R() * 0.3; cell.d2 = R() * 0.3; cell.spin = Math.floor(R() * 4) * PI / 2; });
  return { cols, rows, g, cs: 40, x0: 960 - 380, y0: 470 - 220 };
})();
const PLAYERS = (() => {
  const R = rng(5150), out = []; let tries = 0;
  while (out.length < 44 && tries < 5000) {
    tries++;
    const x = 120 + R() * 1680, y = 150 + R() * 860, s = 34 + R() * 18;
    if (x > 640 && x < 1660 && y > 360 && y < 780) continue;
    if (x < 640 && y < 480) continue;
    if (out.some(o => Math.hypot(o.x - x, o.y - y) < 70)) continue;
    out.push({ x, y, s, c: [C.white, C.yellow, C.blue, C.black][out.length % 4] });
  }
  return out;
})();
function s4(t) {
  if (t < 49.7 || t > 58.1) return;
  const OUT = 1 - eIn(seg(t, 57.55, 57.95));
  const shrink = eIO(seg(t, 54.45, 55.0));
  const gs = lerp(1, 0.42, shrink), gx = lerp(960, 390, shrink), gy = lerp(470, 290, shrink);
  ctx.save(); ctx.translate(gx, gy); ctx.scale(gs * OUT, gs * OUT); ctx.translate(-960, -470);
  const shake = (t > 50.8 && t < 51.75) ? Math.sin(t * 70) * 6 : 0;
  ctx.translate(shake, 0);
  const mon = eBack(seg(t, 50.25, 50.6));
  if (mon > 0) at(960, 470, 0, mon, mon, () => { rect(0, 0, 820, 500, C.black); rect(0, 280, 44, 70, C.black); rect(0, 318, 230, 20, C.black); });
  const { g, cs, x0, y0, cols } = GAME;
  const done = t > 52.55;
  for (const cell of g) {
    const tx = x0 + cell.c * cs + cs / 2, ty = y0 + cell.r * cs + cs / 2;
    if (done) { rect(tx, ty, cs + 0.6, cs + 0.6, cell.col); continue; }
    const w = g[cell.wrong], wx = x0 + w.c * cs + cs / 2, wy = y0 + w.r * cs + cs / 2;
    const uA = seg(t, 49.95 + cell.d, 50.55 + cell.d), uC = seg(t, 51.75 + cell.d2, 52.2 + cell.d2);
    if (uA <= 0) continue;
    let x = lerp(cell.sx, wx, eIO(uA)), y = lerp(cell.sy, wy, eIO(uA)) - Math.sin(PI * uA) * 120;
    let r = cell.spin * (1 - uA);
    if (uA >= 1 && uC <= 0) { x += Math.sin(t * 40 + cell.c) * 4; y += Math.cos(t * 37 + cell.r) * 4; r = Math.sin(t * 20 + cell.c * 3) * 0.2; }
    if (uC > 0) { x = lerp(wx, tx, eBack(uC)); y = lerp(wy, ty, eBack(uC)); r = 0; }
    const sz = uA < 1 ? lerp(24, cs, uA) : cs;
    at(x, y, r, 1, 1, () => rect(0, 0, sz + 0.6, sz + 0.6, cell.col));
  }
  if (done) {
    // tiny pixel hero hops
    const hop = Math.max(0, Math.sin((t - 52.5) * 5)) > 0.6 ? cs : 0;
    rect(x0 + 4 * cs + cs / 2, y0 + 6 * cs + cs / 2, cs, cs, C.blue); rect(x0 + 4 * cs + cs / 2, y0 + 7 * cs + cs / 2, cs, cs, C.blue);
    rect(x0 + 4 * cs + cs / 2, y0 + 6 * cs + cs / 2 - hop, cs, cs, C.white); rect(x0 + 4 * cs + cs / 2, y0 + 7 * cs + cs / 2 - hop, cs, cs, C.black);
  }
  ctx.restore();
  // book shrinking into the pixels
  const bk = 1 - eIn(seg(t, 49.8, 50.1));
  if (t < 50.1 && bk > 0) at(960, 560, 0, bk, bk, () => { rectTL(-165, -215, 330, 430, C.blue); rectTL(-165, -215, 24, 430, C.black); });
  photo(t, 52.55, 54.75, 1080, 430, 660, 400, 0.06, 'game', 4);
  // counter
  const ck = env(t, 54.9, 57.95);
  if (ck > 0) {
    const v = Math.round(5000 * eOut(seg(t, 55.0, 56.25)) / 10) * 10;
    text(v.toLocaleString('en-US'), 1150, 520, 250, C.black, ck * (t > 56.25 && t < 56.5 ? 1 + 0.08 * Math.sin(seg(t, 56.25, 56.5) * PI) : 1), -0.03);
    text('PLAYERS', 1150, 700, 112, C.white, env(t, 56.05, 57.95), -0.03);
  }
  PLAYERS.forEach((p, i) => {
    const st = 55.0 + (i / PLAYERS.length) * 1.35, k = env(t, st, 57.95, 0.3);
    if (k <= 0) return;
    const hop = Math.max(0, Math.sin(t * 6 + i)) * 12;
    at(p.x, p.y - hop, Math.sin(t * 3 + i) * 0.06, k, k, () => {
      rect(0, 0, p.s, p.s, p.c);
      const e = (p.c === C.black || p.c === C.blue) ? C.white : C.black;
      rect(-p.s * 0.2, -p.s * 0.08, p.s * 0.14, p.s * 0.14, e); rect(p.s * 0.2, -p.s * 0.08, p.s * 0.14, p.s * 0.14, e);
    });
  });
}

// ================= SCENE 5 · Graffiti =================
const GRAF = [
  { t: 59.0,  x: 360,  y: 760, ty: 2, r: 85, c: C.blue,   rot: 0 },
  { t: 59.55, x: 560,  y: 690, ty: 1, r: 95, c: C.yellow, rot: 0.2 },
  { t: 60.1,  x: 760,  y: 790, ty: 3, r: 80, c: C.black,  rot: 0 },
  { t: 60.65, x: 960,  y: 700, ty: 4, r: 90, c: C.blue,   rot: 0 },
  { t: 61.2,  x: 1140, y: 790, ty: 0, r: 80, c: C.yellow, rot: 0.4 },
];
const STAR5 = { t: 67.05, x: 1330, y: 640, r: 115, c: C.yellow };
function s5(t) {
  if (t < 57.9 || t > 68.1) return;
  const OUT = 1 - eIn(seg(t, 67.55, 67.95));
  const slide = 820 * (1 - eBack(seg(t, 58.0, 58.65)));
  // brick wall
  ctx.save(); ctx.translate(960, 630 + slide); ctx.scale(OUT, OUT); ctx.translate(-960, -630);
  ctx.save(); ctx.beginPath(); ctx.rect(160, 330, 1600, 600); ctx.clip();
  for (let r = 0; r < 10; r++) for (let c = -1; c < 11; c++) rectTL(160 + c * 160 + (r % 2) * 80 + 5, 330 + r * 66 + 5, 150, 56, C.white);
  ctx.restore();
  // graffiti shapes made of spray
  const tf = Math.min(t, 61.85);
  for (const g of GRAF) {
    const u = seg(t, g.t, g.t + 0.45); if (u <= 0) continue;
    const s = eOut(u) * (1 + Math.sin(u * 20) * 0.03 * (1 - u));
    const big = { 0: g.r * 1.6, 1: g.r * 1.6, 2: g.r * 2, 3: g.r * 1.8, 4: g.r * 1.8 }[g.ty];
    shape(g.ty, g.x, g.y, big * s, g.rot, g.c);
    const dr = eOut(seg(t, g.t + 0.4, g.t + 1.6)) * 70;
    if (dr > 0) { rectTL(g.x - g.r * 0.35, g.y + g.r * 0.4, 9, dr, g.c); rectTL(g.x + g.r * 0.2, g.y + g.r * 0.45, 8, dr * 0.6, g.c); }
  }
  const su = seg(t, STAR5.t, STAR5.t + 0.5);
  if (su > 0) star(STAR5.x, STAR5.y, STAR5.r * eBack(su), STAR5.r * 0.45 * eBack(su), 5, STAR5.c, -PI / 2 + (1 - su) * 2);
  ctx.restore();

  // Mini-me with a spray can
  const mk = OUT * (t < 58.3 ? 0 : 1);
  const x = kf(t, [[58.3, -120], [58.95, 150], [59.4, 160], [59.55, 360], [60.0, 370], [60.1, 560], [60.55, 570], [60.65, 760], [61.1, 770], [61.2, 940], [66.7, 940], [66.95, 1080]]);
  const walking = (t > 58.3 && t < 58.95) || (t > 66.7 && t < 66.95);
  const turnF = seg(t, 62.3, 62.6), turnB = seg(t, 66.6, 66.85);
  let fx = 1, back = true;
  if (t > 62.3 && t < 66.6) { fx = Math.cos(PI * turnF); back = fx > 0; fx = Math.abs(fx); }
  if (t >= 66.6) { fx = Math.cos(PI * (1 - turnB)); back = fx > 0; fx = Math.abs(fx); }
  const facingFront = !back;
  const spraying = !facingFront && t > 58.95 && t < 61.85;
  let aR = back ? 2.2 + Math.sin(t * 9) * (spraying ? 0.12 : 0) : 0.25;
  if (t > 61.85 && t < 62.3) aR = 2.2; // frozen mid-spray
  if (t > 66.85) aR = 2.35;
  const shrug = (t > 65.9 && t < 66.6) ? eBack(seg(t, 65.9, 66.15)) : 0;
  const tc = mk > 0 ? 1 : 0;
  person({ x, y: 1010, k: mk, back, fx, walk: walking ? 1 : 0, ph: t * 11, can: true, aR: facingFront ? Math.max(0.25, shrug * 1.2) : aR, aL: shrug * 1.2, shrug, headRot: -shrug * 0.12,
    eyes: (t > 62.6 && t < 65.4) ? 'wide' : null, oMouth: t > 62.6 && t < 65.4, mouth: talkMouth(t, 65.5, 66.8), bubble: t > 65.45 && t < 66.9 ? eBack(seg(t, 65.45, 65.7)) * (1 - eIn(seg(t, 66.7, 66.9))) : 0,
    bubbleC: C.blue, sweat: (t > 62.8 && t < 64.6) ? eBack(seg(t, 62.8, 63.0)) * (1 - eIn(seg(t, 64.4, 64.6))) : 0, sweatY: seg(t, 62.8, 64.6) * 40, blink: blinking(t, 3), t });
  // spray mist (freezes in the air when he gets caught)
  const sprayAt = (tg, gx, gy, col, a, b) => {
    if (t < a || t > b + 1.2) return;
    const [hx, hy] = handPos(x, 1010, 1, 2.2);
    const nx = hx + 0, ny = hy - 70;
    const R = rng(Math.floor(a * 100));
    for (let j = 0; j < 16; j++) {
      const off = R(), jx = (R() - 0.5) * 120, jy = (R() - 0.5) * 120;
      let u = ((Math.min(tg, b) - a) * 2.5 + off) % 1;
      if (Math.min(tg, b) - a < off / 2.5) continue;
      let px = lerp(nx, gx + jx, u), py = lerp(ny, gy + jy, u);
      let sz = 5 + 5 * (1 - u);
      if (tg >= 61.85 && t > 62.9) { const f = seg(t, 62.9, 63.8); py += 900 * f * f; sz *= 1 - f; }
      if (sz > 0) circ(px, py, sz, col);
    }
  };
  for (const g of GRAF) sprayAt(tf, g.x, g.y, g.c, g.t - 0.15, Math.min(g.t + 0.45, 61.85));
  sprayAt(tf, 1260, 690, C.blue, 61.6, 61.85); // caught mid-spray
  if (t > 66.9) sprayAt(t, STAR5.x, STAR5.y, C.yellow, 66.9, 67.45);
  // mural photo
  photo(t, 59.55, 61.5, 1420, 420, 520, 340, -0.06, 'mural', 5);
}

// ================= SCENE 6 · What it taught me (calm) =================
const ICON_X = [360, 760, 1160, 1560];
const ZIG = ICON_X.map((_, j) => { const R = rng(60 + j); return Array.from({ length: 7 }, (_, i) => 590 + (i % 2 ? -1 : 1) * (35 + R() * 35)); });
function drawIcon(j, t) {
  switch (j) {
    case 0: [[-50, 60, C.white], [0, 110, C.yellow], [50, 80, C.blue]].forEach(([dx, h, c], i) => { const hh = h * (0.8 + 0.2 * Math.sin(t * 2 + i)); rectTL(dx - 18, 70 - hh, 36, hh, c); }); break;
    case 1: rect(0, 0, 110, 150, C.blue); rect(-48, 0, 14, 150, C.black); rect(8, -30, 60, 12, C.yellow); break;
    case 2: rect(0, -10, 180, 120, C.black); rect(0, -10, 156, 96, C.blue); rect(-40, 20, 24, 24, C.yellow); rect(30, -20, 24, 24, C.white); rect(0, 62, 20, 30, C.black); rect(0, 78, 90, 12, C.black); break;
    case 3: rect(0, 10, 60, 120, C.yellow); rect(0, -58, 26, 16, C.black); circ(0, -72, 10, C.black); break;
  }
}
function s6(t) {
  if (t < 67.9 || t > 99.0) return;
  // icons + lines (68 – 79.9)
  const OUT1 = 1 - eIn(seg(t, 79.4, 79.85));
  if (t < 79.9) {
    ICON_X.forEach((ix, j) => {
      const k = eBack(seg(t, 68.1 + j * 0.15, 68.55 + j * 0.15)) * OUT1;
      if (k > 0) at(ix, 310 + Math.sin(t * 1.5 + j) * 5, 0, k * 1.5, k * 1.5, () => drawIcon(j, t));
      const draw = seg(t, 70.85 + j * 0.08, 71.6 + j * 0.08); if (draw <= 0 || OUT1 <= 0) return;
      const nerv = (t > 72.35 && t < 73.45) ? Math.min(1, seg(t, 72.35, 72.6)) : 0;
      const rise = eIO(seg(t, 73.4 + j * 0.06, 74.3 + j * 0.06));
      const pts = ZIG[j].map((zy, i) => {
        const x = ix - 140 + i * (280 / 6);
        let y = zy + Math.sin(t * 45 + i * 2 + j) * 12 * nerv;
        y = lerp(y, 665 - (i / 6) * 170, rise);
        return [x, y];
      });
      const n = draw * 6, full = Math.floor(n), vis = pts.slice(0, full + 1);
      if (full < 6) { const a = pts[full], b = pts[full + 1]; vis.push([lerp(a[0], b[0], n - full), lerp(a[1], b[1], n - full)]); }
      ctx.save(); ctx.translate(ix, 590); ctx.scale(OUT1, OUT1); ctx.translate(-ix, -590);
      line(vis, 12, C.white);
      if (rise > 0.5) { const a = pts[5], b = pts[6], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), g = eBack(seg(rise, 0.5, 1)); at(b[0], b[1], ang, g, g, () => poly([[-6, -20], [26, 0], [-6, 20]], C.white)); }
      ctx.restore();
    });
  }
  // staircase (79.9 – 83.9)
  const OUT2 = 1 - eIn(seg(t, 83.4, 83.85));
  if (t > 79.85 && t < 83.9) {
    for (let i = 0; i < 5; i++) {
      const u = eOut(seg(t, 79.95 + i * 0.1, 80.55 + i * 0.1)); if (u <= 0) continue;
      const h = (i + 1) * 100, x = 640 + i * 230;
      at(x, 1010, 0, OUT2, OUT2, () => { rectTL(-115, -h * u, 230, h * u + 80, C.blue); rectTL(-115, -h * u, 230, 12, C.white); });
    }
  }
  // Mini-me (74.4 – 83.85)
  if (t > 74.3 && t < 83.9) {
    const walkIn = seg(t, 74.4, 76.0);
    const hopU = seg(t, 81.0, 81.6);
    const x = hopU > 0 ? lerp(420, 640, eIO(hopU)) : lerp(-120, 420, walkIn);
    const y = hopU > 0 ? lerp(1010, 910, eIO(hopU)) - Math.sin(PI * hopU) * 80 : 1010;
    const land = seg(t, 81.6, 81.85), sq = 1 - Math.sin(PI * land) * 0.08;
    const walking = walkIn > 0 && walkIn < 1;
    person({ x, y, k: OUT2, walk: walking ? 0.8 : 0, ph: t * 8, sy: sq, ey: (t > 76 && t < 79.9) ? -4 : (t > 82 ? -3 : 0), ex: t > 81.7 ? 4 : (walking ? 3 : 0), blink: blinking(t, 4), legs: hopU > 0 && hopU < 1 ? [0.4, -0.4] : null, t });
  }
  // map: ITALY -> PERU (83.9 – 98.9)
  if (t > 83.8) {
    const MO = 1 - eIn(seg(t, 98.5, 98.85));
    const mk = (a) => eOut(seg(t, a, a + 0.7)) * MO;
    // waves
    for (let r = 0; r < 4; r++) {
      const wk = mk(84.0 + r * 0.08); if (wk <= 0) continue;
      const y = 470 + r * 90, off = ((t * 18 + r * 35) % 70);
      ctx.save(); ctx.beginPath(); ctx.rect(560, 0, 820, 1080); ctx.clip();
      for (let x = 520 - off; x < 1420; x += 70) { const by = y + Math.sin(t * 1.6 + x * 0.02) * 5; at(x, by, 0, wk, wk, () => poly([[-22, 10], [22, 10], [0, -12]], r % 2 ? C.white : C.blue)); }
      ctx.restore();
    }
    // PERU (left — west) and ITALY (right — east)
    const pk = mk(84.0);
    if (pk > 0) at(380, 580, 0, pk, pk, () => poly([[-80, -150], [60, -170], [120, -60], [90, 100], [0, 160], [-80, 40], [-120, -60]], C.white));
    const ik = mk(84.15) * (1 - 0.1 * eSine(seg(t, 94.5, 96.5)));
    if (ik > 0) at(1560, 470, 0, ik * 1.05, ik * 1.05, () => {
      poly([[-120, -170], [-40, -185], [40, -175], [70, -150], [60, -120], [90, -60], [150, 0], [200, 40], [235, 60], [230, 85], [195, 70], [165, 60],
            [150, 100], [130, 160], [105, 175], [110, 130], [80, 90], [20, 30], [-30, -40], [-70, -90], [-110, -120], [-130, -150]], C.yellow);
      poly([[60, 195], [130, 190], [85, 232]], C.yellow); rect(-60, 50, 40, 80, C.yellow);
    });
    text('ITALY', 1580, 770, 84, C.black, mk(86.8) * (ik > 0 ? 1 : 0));
    text('PERU', 380, 830, 84, C.black, mk(88.7));
    // the boat crosses from Italy to Peru, slowly
    const bk = mk(86.15);
    if (bk > 0) {
      const p = eSine(seg(t, 86.9, 97.75));
      const bump = t > 97.75 ? Math.sin(seg(t, 97.75, 98.2) * PI * 2) * 0.08 * (1 - seg(t, 97.75, 98.2)) : 0;
      const pos = (q) => [lerp(1370, 545, q), 610 + Math.sin(q * PI) * 40];
      for (let j = 1; j <= 10; j++) { const q = p - j * 0.012; if (q <= 0) continue; const [wx, wy] = pos(q); circ(wx + 50, wy + 8, 7 * (1 - j / 11) * bk, C.white); }
      const [x, y] = pos(p);
      at(x, y + Math.sin(t * 2.5) * 5, Math.sin(t * 2) * 0.06 + bump, bk * 1.3, bk * 1.3, () => {
        half(0, 0, 56, C.black); rectTL(-3, -110, 7, 112, C.black);
        poly([[-6, -104], [-6, -12], [-66, -12]], C.white); poly([[6, -96], [6, -30], [44, -30]], C.white);
        poly([[4, -112], [4, -98], [28, -105]], C.yellow);
      });
    }
  }
}

// ================= SCENE 7 · Why IE =================
const CITY = [
  [270, 120, 230, C.blue, 'tri'], [390, 90, 320, C.black, ''], [500, 140, 200, C.white, 'half'], [640, 100, 380, C.blue, 'ant'],
  [760, 130, 260, C.black, ''], [895, 100, 430, C.white, 'tri'], [1010, 140, 300, C.blue, ''], [1150, 110, 360, C.black, 'half'],
  [1280, 150, 220, C.white, ''], [1420, 100, 340, C.blue, 'ant'], [1540, 130, 250, C.black, 'tri'], [1660, 90, 180, C.white, ''],
];
const CLASS = [
  { x: 450,  kit: { skin: C.yellow, hair: C.black, shirt: C.white, shorts: C.black, socks: C.white }, hairStyle: 'bowl' },
  { x: 650,  kit: { skin: C.black, hair: C.yellow, shirt: C.yellow, shorts: C.blue, socks: C.yellow }, hairStyle: 'bun' },
  { x: 1070, kit: { skin: C.white, hair: C.yellow, shirt: C.black, shorts: C.white, socks: C.black, trim: C.white }, hairStyle: 'long' },
  { x: 1270, kit: { skin: C.yellow, hair: C.black, shirt: C.black, shorts: C.yellow, socks: C.white, trim: C.yellow }, hairStyle: 'spike' },
  { x: 1470, kit: { skin: C.black, hair: C.white, shirt: C.white, shorts: C.yellow, socks: C.blue, trim: C.blue }, hairStyle: 'bowl' },
];
function s7(t) {
  if (t < 98.4 || t > 124.2) return;
  const OUT = 1 - eIn(seg(t, 123.6, 124.0));
  // skyline rises
  CITY.forEach(([x, w, h, c, roof], i) => {
    const u = eBack(seg(t, 98.9 + i * 0.07, 99.4 + i * 0.07)) * OUT; if (u <= 0) return;
    ctx.save(); ctx.translate(x, 700); ctx.scale(OUT, u);
    rectTL(-w / 2, -h, w, h, c);
    if (roof === 'tri') poly([[-w / 2, -h], [w / 2, -h], [0, -h - 60]], c);
    if (roof === 'half') half(0, -h, w / 2.4, c, PI);
    if (roof === 'ant') { rectTL(-4, -h - 70, 8, 70, c); circ(0, -h - 74, 9, C.yellow); }
    const wc = c === C.white ? C.blue : C.yellow;
    let n = 0;
    for (let yy = -h + 30; yy < -30; yy += 46) for (let xx = -w / 2 + 22; xx < w / 2 - 20; xx += 38) {
      n++;
      const on = seg(t, 101.15 + i * 0.06 + (n % 5) * 0.03, 101.35 + i * 0.06 + (n % 5) * 0.03);
      if (on > 0) rect(xx + 6, yy, 16 * eBack(on), 20 * eBack(on), wc);
    }
    ctx.restore();
  });
  const sk = eOut(seg(t, 98.9, 99.4)) * OUT;
  if (sk > 0) rect(960, 706, 1600 * sk, 12, C.black);
  // IE UNIVERSITY — plain bold letters, no logo
  const word = 'IE UNIVERSITY', size = 140;
  if (t > 99.8) {
    ctx.font = `900 ${size}px ${FONT}`;
    const widths = [...word].map(ch => ctx.measureText(ch).width), total = widths.reduce((a, b) => a + b, 0);
    let x = 960 - total / 2;
    [...word].forEach((ch, i) => {
      const u = seg(t, 99.8 + i * 0.035, 100.25 + i * 0.035);
      if (u > 0 && ch !== ' ') text(ch, x + widths[i] / 2, lerp(-150, 150, eBounce(u)), size, C.black, OUT);
      x += widths[i];
    });
  }
  // classmates from all over the world
  const CL_OUT = (i) => 1 - eIn(seg(t, 119.2 + i * 0.05, 119.55 + i * 0.05));
  const startle = Math.sin(PI * seg(t, 110.15, 110.4)) * 30;
  const cheer = (t > 117.9 && t < 119.0) ? Math.abs(Math.sin((t - 117.9) * 9)) * 30 : 0;
  CLASS.forEach((c, i) => {
    const k = eBack(seg(t, 102.8 + i * 0.18, 103.2 + i * 0.18)) * CL_OUT(i); if (k <= 0) return;
    const away = eIO(seg(t, 110.6, 111.1)) * (c.x < 960 ? -70 : 70);
    const lazy = (t > 108.6 + i * 0.15 && t < 109.7) ? eOut(seg(t, 108.6 + i * 0.15, 109.1 + i * 0.15)) * 1.9 * (1 - eIn(seg(t, 109.4, 109.7))) : 0;
    const ch = cheer > 0 ? 2.6 : 0;
    person({ x: c.x + away, y: 1030 - startle - cheer, k, headShape: 'circle', hairStyle: c.hairStyle, kit: c.kit, aR: Math.max(lazy, ch), aL: ch, rot: (t > 110.6 && t < 113) ? (c.x < 960 ? -0.07 : 0.07) : 0,
      blink: blinking(t, i + 5), eyes: (t > 110.15 && t < 110.9) ? 'wide' : null, ex: (t > 110.2 && t < 113) ? (c.x < 960 ? 4 : -4) : 0, walk: (t > 110.6 && t < 111.1) ? 1 : 0, ph: t * 11, t });
  });
  // the project nobody else wants: a heavy box
  const boxDrop = seg(t, 109.9, 110.15), lift = eBack(seg(t, 111.6, 112.2));
  const boxOut = 1 - eIn(seg(t, 113.35, 113.7));
  const drawBox = () => {
    if (boxDrop <= 0 || boxOut <= 0) return;
    const by = lift > 0 ? lerp(945, 730, lift) : lerp(-200, 945, eIn(boxDrop));
    const sq = (t > 110.15 && t < 110.35) ? 1 - Math.sin(seg(t, 110.15, 110.35) * PI) * 0.15 : 1;
    at(960, by + 85 * (1 - sq), 0, boxOut * (2 - sq), boxOut * sq, () => { rect(0, 0, 170, 170, C.black); poly([[0, -58], [62, 50], [-62, 50]], C.yellow); rect(0, -4, 12, 46, C.black); circ(0, 32, 7, C.black); });
  };
  // Mini-me
  const mk = eBack(seg(t, 103.16, 103.56)) * OUT;
  if (mk > 0) {
    let x = kf(t, [[111.1, 860], [111.5, 960], [119.0, 960]]);
    let y = 1030, s = 1, back = false, fx = 1;
    if (t > 119.0) y = kf(t, [[119.0, 1030], [119.6, 1000]]);
    const handUp = (t > 107.55 && t < 109.7) ? eOut(seg(t, 107.55, 107.68)) * (1 - eIn(seg(t, 109.4, 109.7))) : 0;
    const jump = Math.sin(PI * seg(t, 107.55, 107.85)) * 22 + startle + cheer;
    const lifting = lift > 0 && t < 113.9 ? lift : 0;
    const armsDown = t > 113.7 ? eOut(seg(t, 113.7, 114.1)) : 0;
    // step out of the comfort zone toward the city
    const turn = seg(t, 120.35, 120.55);
    if (t > 120.35) { fx = Math.abs(Math.cos(PI * turn)); back = turn > 0.5; }
    const go = seg(t, 120.55, 123.6);
    if (go > 0) { y = lerp(1000, 735, go); s = lerp(1, 0.5, go); }
    const hopOver = Math.sin(PI * seg(t, 120.85, 121.3)) * 40;
    const walking = (t > 111.1 && t < 111.5) || (t > 119.0 && t < 119.6) || (go > 0 && go < 1);
    // comfort zone circle comes back
    const rk = eBack(seg(t, 119.75, 120.15)) * OUT * lerp(1, 0.35, eIO(seg(t, 121.5, 122.3)));
    if (rk > 0) {
      ring(960, 1000, 230 * rk, 58 * rk, 18 * rk, C.white);
      at(960, lerp(712, 930, eIO(seg(t, 121.5, 122.3))), -0.035, rk, rk, () => { const w = textW('COMFORT ZONE', 70) + 50; rect(0, 0, w, 100, C.black); text('COMFORT ZONE', 0, 0, 70, C.white); });
    }
    person({ x, y: y - jump - hopOver, s, k: mk, back, fx, walk: walking ? 1 : 0, ph: t * 11, aR: Math.max(handUp * PI * 0.96, lifting * 2.75 * (1 - armsDown), cheer > 0 ? 2.6 : 0), aL: Math.max(lifting * 2.75 * (1 - armsDown), cheer > 0 ? 2.6 : 0),
      ey: (t > 113.8 && t < 117.6) ? -5 : (t > 117.6 && t < 119 ? -6 : 0), blink: blinking(t, 6), eyes: (t > 110.15 && t < 110.6) ? 'wide' : null, legs: hopOver > 2 ? [0.5, -0.5] : null, t });
  }
  // zip lines: hand up first
  const zu = seg(t, 107.58, 108.1);
  if (zu > 0 && zu < 1) for (let i = 0; i < 3; i++) { const a = -PI / 2 + (i - 1) * 0.5, d = 150 + zu * 50; bar(892 + Math.cos(a) * d * 0.6, 840 + Math.sin(a) * d * 0.7, 892 + Math.cos(a) * (d + 50) * 0.6, 840 + Math.sin(a) * (d + 50) * 0.7, 14 * (1 - zu), C.white); }
  drawBox();
  // light bulb (ideas) -> rocket (Venture Lab) -> lift-off (real startups)
  const bulb = env(t, 113.75, 115.6);
  if (bulb > 0) at(960, 590, (1 - bulb) * 0.8, bulb, bulb, () => {
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8, p = 1 + 0.15 * Math.sin(t * 8); at(Math.cos(a) * 100 * p, -30 + Math.sin(a) * 100 * p, a, 1, 1, () => rect(0, 0, 34, 10, C.yellow)); }
    circ(0, -30, 64, C.yellow); rect(0, 40, 60, 14, C.white); rect(0, 56, 52, 12, C.black); rect(0, 70, 44, 12, C.white); poly([[-12, 76], [12, 76], [0, 92]], C.black);
  });
  const rocketIn = (a) => eBack(seg(t, a, a + 0.35));
  if (t > 115.5 && t < 119.2) {
    const lift2 = eIn(seg(t, 117.65, 119.0)) * 1400;
    const hover = Math.sin(t * 4) * 6;
    const rx = 960, ry = 570 - lift2 + hover;
    ctx.save(); ctx.translate(rx, ry); ctx.scale(1.4, 1.4); ctx.translate(-rx, -ry);
    // smoke on lift-off
    for (let j = 0; j < 8; j++) { const st = 117.65 + j * 0.08, u = seg(t, st, st + 0.9); if (u <= 0 || u >= 1) continue; circ(960 + (j % 2 ? 1 : -1) * (20 + u * 90 * (1 + j % 3)), 660 + u * 30, 30 * Math.sin(PI * u), C.white); }
    const fl = 0.7 + 0.3 * Math.abs(Math.sin(t * 30)) + (lift2 > 0 ? 0.8 : 0);
    at(rx, ry, 0, 1, 1, () => {
      const f = rocketIn(115.85);
      if (f > 0) { poly([[-26, 75], [26, 75], [0, 75 + 60 * fl * f]], C.yellow); poly([[-14, 75], [14, 75], [0, 75 + 34 * fl * f]], C.white); }
      const b = rocketIn(115.55); if (b > 0) at(0, 0, 0, b, b, () => rect(0, 0, 76, 150, C.white));
      const n = rocketIn(115.65); if (n > 0) at(0, -75, 0, n, n, () => poly([[-38, 0], [38, 0], [0, -66]], C.blue));
      const fi = rocketIn(115.75); if (fi > 0) { at(-38, 50, 0, fi, fi, () => poly([[0, -40], [0, 26], [-36, 26]], C.black)); at(38, 50, 0, fi, fi, () => poly([[0, -40], [0, 26], [36, 26]], C.black)); }
      const w = rocketIn(115.8); if (w > 0) circ(0, -20, 19 * w, C.blue);
    });
    ctx.restore();
  }
}

// ================= SCENE 8 · Mini-me comes back =================
function s8(t) {
  if (t < 123.95 || t > 131.2) return;
  // Mini-me runs back to the centre, jumping and waving for the ball
  if (t < 128.0) {
    const turn = seg(t, 124.0, 124.2), back = turn < 0.5, fx = Math.abs(Math.cos(PI * turn));
    const run = seg(t, 124.2, 124.85);
    const y0 = lerp(735, 930, eOut(run)), s = lerp(0.5, 1, eOut(run));
    const jumping = t > 124.85 && t < 127.35;
    const jump = jumping ? Math.abs(Math.sin((t - 124.85) * 6.5)) * 45 : 0;
    const wave = jumping || (t > 124.2 && t < 124.85);
    const look = t > 127.35;
    person({ x: 960, y: y0 - jump, s, back, fx, walk: run > 0 && run < 1 ? 1.2 : 0, ph: t * 16,
      aL: wave ? 2.6 + Math.sin(t * 14) * 0.4 : 0.2, aR: wave ? 2.6 + Math.sin(t * 14 + PI) * 0.4 : 0.2,
      mouth: talkMouth(t, 124.2, 125.9), bubble: (t > 124.2 && t < 126.1) ? eBack(seg(t, 124.2, 124.45)) * (1 - eIn(seg(t, 125.9, 126.1))) : 0,
      eyes: look && t > 127.5 ? 'wide' : null, ex: look ? 6 : 0, oMouth: t > 127.5, blink: blinking(t, 7), t });
  }
  // ...he bursts into little shapes
  if (t > 128.0 && t < 129.5) {
    const R = rng(8080), cols = [KIT.skin, KIT.shirt, KIT.hair, KIT.trim, KIT.shorts, KIT.socks];
    const dt = t - 128.0;
    for (let i = 0; i < 72; i++) {
      const ox = 960 + (R() - 0.5) * 70, oy = 930 - R() * 216;
      const ang = Math.atan2(oy - 830, ox - 960) + (R() - 0.5) * 0.8, sp = 450 + R() * 750;
      const life = 0.8 + R() * 0.55, size = 14 + R() * 18, ty = R() < 0.55 ? 1 : 0, spin = (R() - 0.5) * 16, c = cols[Math.floor(R() * cols.length)];
      if (dt > life) continue;
      const x = ox + Math.cos(ang) * sp * dt, y = oy + Math.sin(ang) * sp * dt + 900 * dt * dt;
      shape(ty, x, y, size * (1 - eIn(dt / life)), spin * dt, c);
    }
    // flash star at the moment of the burst
    const u = seg(t, 128.0, 128.25); if (u < 1) star(960, 820, 140 * Math.sin(PI * u), 50 * Math.sin(PI * u), 8, C.yellow, u);
  }
  // the big hand that snaps
  const hx = t < 128.6 ? kf(t, [[127.0, 2350], [127.5, 1560]], eBack) : kf(t, [[128.6, 1560], [129.2, 2450]], eIn);
  if (t > 127.0 && t < 129.25) {
    const snap = eOut(seg(t, 127.97, 128.05));
    at(hx, 560, 0, 1.25, 1.25, () => {
      rectTL(110, -82, 700, 164, C.black); rectTL(100, -86, 26, 172, C.blue);
      rect(0, 0, 230, 180, C.white);
      rect(-140, 20, 70, 44, C.white); rect(-132, 64, 56, 40, C.white);
      at(-110, -30, lerp(0.5, -0.95, snap), 1, 1, () => rectTL(-150, -21, 155, 42, C.white));
      at(-90, -80, lerp(0.75, 0.3, snap), 1, 1, () => rectTL(-120, -20, 125, 40, C.white));
      const u = seg(t, 128.0, 128.35);
      if (u > 0 && u < 1) for (let i = 0; i < 9; i++) { const a = -PI * 0.15 - i * PI / 8 - 0.4, d = 70 + u * 120; at(-200 + Math.cos(a) * d, -160 + Math.sin(a) * d, a, 1, 1, () => rect(0, 0, 40 * (1 - u), 10, C.yellow)); }
    });
  }
  // only the ball is left: it rolls in to the centre
  const ru = seg(t, 129.6, 130.7);
  if (ru > 0) { const x = lerp(-100, 960, eOut(ru)); football(x, 840 - Math.abs(Math.sin(ru * PI * 2)) * 30 * (1 - ru), 46, x / 46); }
}

// ================= SCENE 9 · Ending =================
function s9(t) {
  if (t < 131) return;
  // ball, kicked hard out of frame on the line
  const fly = seg(t, 132.15, 132.55);
  if (fly < 1) {
    const x = 960 + 1500 * fly, y = 840 - 1000 * fly + 120 * fly * fly;
    const sq = t > 132.15 && t < 132.22 ? 0.8 : 1;
    football(x, y, 46, t > 132.15 ? 960 / 46 + fly * 30 : 960 / 46, 1);
    if (fly > 0) { const dx = -0.83, dy = 0.55; for (let i = 0; i < 4; i++) { const o = (i - 1.5) * 28; bar(x + dx * 70 - dy * o, y + dy * 70 + dx * o, x + dx * (240 + i * 30) - dy * o, y + dy * (240 + i * 30) + dx * o, 8, C.white); } }
    void sq;
  }
  const iu = seg(t, 132.15, 132.45); if (iu > 0 && iu < 1) star(912, 850, 90 * Math.sin(PI * iu), 34 * Math.sin(PI * iu), 8, C.yellow, iu);
  // the kicking boot (sock + boot shapes)
  if (t > 131.4 && t < 133.0) {
    const rise = eOut(seg(t, 131.4, 131.75)), out = eIn(seg(t, 132.45, 132.95));
    const phi = t < 131.9 ? -0.55 : t < 132.15 ? lerp(-0.55, 0.32, eIn(seg(t, 131.9, 132.15))) : lerp(0.32, 0.75, eOut(seg(t, 132.15, 132.4)));
    at(700, 1500 + (1 - rise) * 500 + out * 700, phi, 1, 1, () => {
      rectTL(-38, -600, 76, 600, C.blue); rectTL(-38, -600, 76, 26, C.white);
      rectTL(-40, -660, 120, 64, C.black); poly([[80, -660], [80, -596], [140, -596]], C.black);
    });
  }
  // title + credits
  const w1 = eBack(seg(t, 132.75, 133.1)), w2 = eBack(seg(t, 132.9, 133.25)), w3 = eBack(seg(t, 133.1, 133.5));
  text('NO', 960 - textW('NO EASY', 210) / 2 + textW('NO', 210) / 2, lerp(-200, 420, w1), 210, C.white, w1 > 0 ? 1 : 0);
  text('EASY', 960 + textW('NO EASY', 210) / 2 - textW('EASY', 210) / 2, lerp(-200, 420, w2), 210, C.white, w2 > 0 ? 1 : 0);
  text('PASSES.', 960, lerp(-200, 630, w3), 210, C.black, w3 > 0 ? 1 : 0);
  text('Written and voiced by Àlec Picas Llosa.', 960, 860, 40, C.black, eBack(seg(t, 133.9, 134.2)), 0, 800);
  text('Animation made with AI tools.', 960, 916, 40, C.black, eBack(seg(t, 134.1, 134.4)), 0, 800);
}

// ================= frame =================
function drawFrame(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  s1(t); s2(t); s3(t); s4(t); s5(t); s6(t); s7(t); s8(t); s9(t);
  for (const tr of TRANSITIONS) burst(t, tr);
}

async function initAnim(canvas) {
  ctx = canvas.getContext('2d');
  const f1 = new FontFace(FONT, 'url(fonts/Inter-Black.otf)', { weight: '900' });
  const f2 = new FontFace(FONT, 'url(fonts/Inter-ExtraBold.otf)', { weight: '800' });
  await Promise.all([f1.load(), f2.load()]).then(fs => fs.forEach(f => document.fonts.add(f)));
  await loadImages();
}
