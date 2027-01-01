/* ================= K.O. RUSH =================
   Een goede zet is een klap. Mat in 1 is een knock-out, mat in 2 is een combo van twee. Acht bazen, drie harten, opnieuw binnen een seconde.
   Alles staat op een canvas. Figuren, geluid en opslag komen uit index.html via RUSH_INIT(X); de stellingen staan in rush-data.js.
   Ring = de twee vechters in hun kamer, Board = het schaakbord, Fight = de regels van een ronde. */
window.RUSH_INIT = X => {
'use strict';
const { TWR, TWB, ST, save, xKing, pimg, tone, noise, SFX, safeIn } = X;
const TAU = Math.PI * 2, cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, Q = (t, a, b) => cl((t - a) / (b - a)), mix = (a, b, u) => a + (b - a) * u, rr = (a, b) => a + Math.random() * (b - a);
const eo = u => 1 - Math.pow(1 - u, 3), ei = u => u * u * u, io = u => u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2, bk = u => 1 + 2.7 * Math.pow(u - 1, 3) + 1.7 * Math.pow(u - 1, 2);
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
const shuf = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]] } return a };
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches, nf = n => Math.round(n).toLocaleString('en-US'), mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c };
const FIRE = ['#fff', '#fff3b0', '#ffd23a', '#ff8a1a', '#ff4a1a', '#b0200a', '#3a1410'], DUST = ['#b8a8d8', '#7a6a9a', '#4a3c60', '#2a2040'];
const sq = s => [s.charCodeAt(0) - 97, 8 - +s[1]], nm = (i, j) => 'abcdefgh'[i] + (8 - j);

/* ---------- BAZEN: levens, seconden tot hij slaat, waar hij niet tegen kan, en wat er met het bord gebeurt ---------- */
const BX = [
 { hp: 4, tm: 30, w: '', tip: 'CHECKMATE HIM. THAT IS ONE PUNCH.', say: '"MY BOYS WILL RUN YOU OVER!"', ko: '"TELL... MY BOYS..."' },
 { hp: 5, tm: 28, w: 'b', tip: 'HE CAN NOT STAND OTHER BISHOPS.', say: '"CONFESS! OR BURN!"', ko: '"I CONFESS! I CONFESS!"', fx: 'fire' },
 { hp: 6, tm: 26, w: 'n', tip: 'HE NEVER SEES A KNIGHT COMING.', say: '"THIS BOARD AIN\'T BIG ENOUGH."', ko: '"I WANT MY LAWYER."' },
 { hp: 7, tm: 24, w: 'r', tip: 'ROCK BEATS ROCK.', say: '"HE ROCKS." "I ROLL."', ko: '"THE BAND... IS OVER."', fx: 'beat' },
 { hp: 8, tm: 22, w: 'q', tip: 'ONLY A QUEEN SCARES HER.', say: '"ONE LITTLE BITE, DARLING..."', ko: '"HOW... BITTER."', fx: 'venom' },
 { hp: 8, tm: 10, w: '', tip: '10 SECONDS. THEN HE RINGS.', say: '"YOUR TIME... IS MINE."', ko: '"OUT OF... TIME."', fx: 'clock' },
 { hp: 8, tm: 24, w: '', tip: 'SOMEBODY TURNED OFF THE LIGHT.', say: '"WHAT I EAT, I BECOME."', ko: '"WHO TURNED ON... THE LIGHT?"', fx: 'dark' },
 { hp: 10, tm: 45, w: '2', tip: '2 MOVES. 2 HITS. NO MERCY.', say: '"I ALREADY TOLD MY MOTHER I WON."', ko: '"TELL NO ONE. ESPECIALLY GARY."', fx: 'storm' }];
/* de eerste klap van een nieuwe speler, en de makkelijkste stellingen als het databestand er nog niet is */
const FREE = '3qkb2/3p1p2/8/7Q/2B5/8/8/6K1 h5f7', BASE = ['6k1/5ppp/8/8/8/8/8/3R2K1 d1d8', '7k/6pp/8/8/8/8/5Q2/5RK1 f2f8', '6k1/8/6K1/8/8/8/8/R7 a1a8', '7k/8/5K2/6Q1/8/8/8/8 g5g7', '5rk1/5p1p/5Pp1/8/3Q4/8/8/6K1 d4h8', 'k7/2K5/8/1P6/P7/8/8/1R6 b1a1'];
const mir = l => { const [f, ...s] = l.split(' '); return [f.split('/').map(r => [...r].reverse().join('')).join('/'), ...s.map(m => [...m].map((c, i) => i === 0 || i === 2 ? 'abcdefgh'[7 - 'abcdefgh'.indexOf(c)] : c).join(''))].join(' ') };
const pos = l => { const [f, ...s] = l.split(' '); return { f, s, h: (s.length + 1) / 2 } };
let dataP = null; const need = () => window.RUSH_DATA ? Promise.resolve() : dataP || (dataP = new Promise(r => { const s = document.createElement('script'); s.src = 'rush-data.js'; s.onload = r; s.onerror = () => { dataP = null; r() }; document.head.append(s) }));
/* stapel stellingen voor een baas: zelfde zaadje = zelfde volgorde, voor iedereen */
function deck(st, lp, r) {
 const D = window.RUSH_DATA; if (!D) return shuf(BASE, r).map(pos);
 const cut = (A, a, b) => A.slice(A.length * a | 0, Math.max(4, Math.ceil(A.length * b))), all = (h, a, b) => ['p', 'n', 'b', 'r', 'q'].flatMap(k => cut(D[h][k], a, b));
 let L;
 if (!lp) L = [() => all('m1', 0, .1), () => cut(D.m1.b, 0, .5), () => cut(D.m1.n, 0, .65), () => cut(D.m1.r, .1, .6), () => cut(D.m1.q, .1, .65), () => all('m1', .05, .4), () => all('m1', .25, .75), () => all('m2', 0, .45)][st]();
 else { const a = Math.min(.5, (lp - 1) * .25), b = Math.min(1, a + .6); L = [() => cut(D.m2.p, a, b), () => cut(D.m2.b, a, b), () => cut(D.m2.n, a, b), () => cut(D.m2.r, a, b), () => cut(D.m2.q, a, b), () => all('m1', .5, 1), () => all('m2', .3, 1), () => cut(D.m3.a, Math.min(.5, a), 1)][st]() }
 return shuf(L, r).map(l => pos(r() < .5 ? mir(l) : l));
}

/* ---------- PLAATJES ---------- */
const SPC = new Map(); let skin = -9;
/* stukken in de kleur van de baas; de koning op het bord krijgt zijn kop */
function wear(i) { if (skin === i) return; skin = i; SPC.clear(); TWR.skin(i) }
function piece(k, s, gl, wh) { s = Math.max(8, Math.round(s)); const id = k + (gl || '') + (wh ? 1 : 0) + s; let m = SPC.get(id); if (m) return m; const im = pimg(k); if (!im || !im.complete || !im.naturalWidth) return null; const p = Math.ceil(s * .3); m = mk(s + p * 2, s + p * 2); m.p = p / s; const e = m.getContext('2d'); e.imageSmoothingEnabled = false; if (gl && !wh) { e.shadowColor = gl; e.shadowBlur = s * .22 } e.drawImage(im, p, p, s, s); if (wh) { e.globalCompositeOperation = 'source-in'; e.fillStyle = '#fff'; e.fillRect(0, 0, m.width, m.height) } if (SPC.size > 220) SPC.clear(); SPC.set(id, m); return m }
const WH = new Map(); const white = (i, p) => { const k = i + '_' + p; let m = WH.get(k); if (m) return m; const s = TWR.spr(i, p, 0); m = mk(s.width, s.height); const e = m.getContext('2d'); e.drawImage(s, 0, 0); e.globalCompositeOperation = 'source-in'; e.fillStyle = '#fff'; e.fillRect(0, 0, m.width, m.height); WH.set(k, m); return m };
const HD = [[14, 6], [14, 2], [4, 4], [0, 8], [14, 0], [14, 0], [14, 4], [14, 14]], head = (c, i, x, y, s, o = {}) => { const [a, b] = HD[i]; c.drawImage(o.wh ? white(i, 0) : TWR.spr(i, o.p || 0, 0), a * 3, b * 3, 204, 204, x, y, s, s) };
/* hartje, hand en schedel uit losse blokjes */
const rows = (R, P) => { const m = mk(R[0].length, R.length), c = m.getContext('2d'); R.forEach((r, y) => [...r].forEach((q, x) => { if (P[q]) { c.fillStyle = P[q]; c.fillRect(x, y, 1, 1) } })); return m };
const HEART = ['.KK...KK.', 'KRRK.KRRK', 'KRWRKRRRK', 'KRWRRRRRK', 'KRRRRRRDK', '.KRRRRDK.', '..KRRDK..', '...KDK...', '....K....'], HRT = rows(HEART, { K: '#14040c', R: '#ff2a4d', W: '#ffd0da', D: '#a80d30' }), HRT0 = rows(HEART, { K: '#14040c', R: '#2c1c3c', W: '#3c2a50', D: '#221430' });
const HAND = rows(['....KK......', '...KWWK.....', '...KWWK.....', '...KWWK.....', '...KWWKKK...', '...KWWKWWKK.', '.KKKWWKWWKWK', 'KWWKWWWWWWWK', 'KWWWWWWWWWWK', '.KWWWWWWWWWK', '..KWWWWWWWK.', '..KWWWWWWWK.', '...KSSSSSK..', '...KKKKKKK..'], { K: '#14040c', W: '#fff', S: '#c8b8e8' });

const ST2P = '"Press Start 2P"', RUS = '"Russo One"';
function T(c, s, x, y, z, k = '#fff', al = 'left', f, o = {}) { c.font = (f ? 'italic ' : '') + z + 'px ' + (f ? RUS : ST2P); c.textAlign = al; c.textBaseline = 'middle'; c.lineJoin = 'round'; const d = Math.max(2, z * .09); c.fillStyle = o.sh || '#000'; c.strokeStyle = '#000'; c.lineWidth = Math.max(3, z * .17); c.strokeText(s, x + d, y + d); c.strokeText(s, x, y); c.fillText(s, x + d, y + d); c.fillStyle = k; c.fillText(s, x, y) }
const grad = (c, y, z, K) => { const g = c.createLinearGradient(0, y - z * .5, 0, y + z * .5); K.forEach((k, i) => g.addColorStop(i / (K.length - 1), k)); return g };
const fitZ = (c, s, z, w) => { c.font = 'italic ' + z + 'px ' + RUS; const m = c.measureText(s).width; return m > w ? z * w / m : z };

/* ---------- GELUID: elke klap een toon hoger ---------- */
const SC = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24, 27], hz = n => 220 * Math.pow(2, n / 12);
const snd = {
 pick: () => tone(620, .035, 'square', .035, 760), drop: () => { tone(150, .06, 'triangle', .16, 80); noise(.03, .1, 1400) }, no: () => tone(170, .07, 'square', .04, 120),
 slam: () => { noise(.09, .34, 4200, 0, 300); tone(150, .12, 'square', .1, 48) },
 hit(n, k) { const f = hz(SC[n % SC.length] + (n >= SC.length ? 12 : 0)); SFX.cap && k > 0 && SFX.cap(); tone(f, .1, 'square', .07); tone(f * 1.5, .16, 'triangle', .1, null, .045); if (k > 1) { tone(f * 2, .2, 'square', .05, null, .09); noise(.22, .2, 6500, 0, 500) } },
 jab: n => { noise(.06, .2, 3000, 0, 600); tone(hz(SC[n % SC.length]) * 2, .06, 'square', .05) },
 ouch: () => { noise(.3, .36, 1500, 0, 90); tone(190, .36, 'sawtooth', .12, 46); SFX.bad && SFX.bad() },
 tick: u => tone(u ? 1180 : 880, .04, 'square', .045), wave: () => noise(.2, .07, 900, 0, 4200),
 coin: () => { tone(988, .06, 'square', .06); tone(1319, .22, 'square', .06, null, .06) }
};
const vo = t => { if (ST.voice) try { X.sayFile(t) } catch (e) { } };

/* ================= DE RING ================= */
class Ring {
 constructor() { this.t = 0; this.P = []; this.fx = []; this.q = []; this.b = 0; this.reset() }
 reset() { this.me = { s: 'idle', t: this.t, n: 0 }; this.him = { s: 'idle', t: this.t }; this.q = []; this.stop = 0; this.slow = 0; this.shk = 0; this.kx = 0; this.ky = 0; this.fl = null; this.wind = 0; this.dark = 0 }
 at(d, f) { this.q.push([this.t + d, f]) }
 /* maten: x/y/w van het vak, fl = vloer, K = grootte van jouw koning, B = grootte van de baas */
 size(o) { Object.assign(this, o) }
 get mx() { return this.x + this.w * .26 } get hx() { return this.x + this.w * .715 }
 set(w, s, o) { Object.assign(this[w], { s, t: this.t }, o) }
 shake(v, x = 0, y = 0) { this.shk = Math.min(1, this.shk + v); if (!calm()) { this.kx += x; this.ky += y } }
 flash(c, a = .8, d = .12) { this.fl = { c, a: calm() ? a * .3 : a, d, t: 0 } }
 pt(p) { if (this.P.length < 420) this.P.push(Object.assign({ a: 0, vx: 0, vy: 0, g: 0, l: .7, s: 5, c: FIRE, dr: 1 }, p)) }
 boom(x, y, n, v, c, g = 420) { for (let i = 0; i < n; i++) { const a = rr(0, TAU), s = rr(v * .2, v); this.pt({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - v * .2, g, s: rr(3, 9) | 0, l: rr(.35, .95), c: c || FIRE }) } }
 star(x, y, r, c = '#fff', d = .16) { this.fx.push({ k: 'star', x, y, r, c, d, t: this.t, a: rr(0, 1) }) } ring(x, y, r, c, d = .4, w = 5) { this.fx.push({ k: 'ring', x, y, r, c, d, w, t: this.t }) }
 text(s, x, y, z, c, d = .8, o = {}) { this.fx.push({ k: 'txt', s, x, y, z, c, d, t: this.t, ...o }) }
 get face() { return [this.hx - this.B * 8, this.fl_ - this.B * 48] }
 /* jij slaat: 0 tik, 1 klap, 2 hard, 3 super, 4 knock-out. then() komt op het moment van de klap */
 hit(k, n, then) {
  const me = this.me; me.n++; const sup = k === 3 || k === 4 && this.sup; this.set('me', 'dash', { p: [2, 5, 4][me.n % 3], k });
  const land = (kk, last) => { const [fx, fy] = this.face, S = this.B, x = fx + rr(-6, 6) * S, y = fy + rr(-8, 8) * S; this.star(x, y, S * [9, 15, 22, 15, 30][kk], '#fff'); this.ring(x, y, S * [14, 26, 42, 26, 80][kk], kk > 1 ? '#ffe066' : '#fff', .32); this.boom(x, y, [5, 12, 22, 7, 44][kk], S * [60, 110, 170, 110, 260][kk]); this.set('him', 'hurt', { k: kk }); if (last) { this.stop = [.045, .085, .15, .05, .42][kk]; this.shake([.18, .32, .5, .2, 1][kk], S * [2, 4, 7, 2, 12][kk]); if (kk > 1) this.flash('#fff', kk > 3 ? .95 : .5, kk > 3 ? .2 : .1) } };
  if (sup) { /* reeks van zes, dan de uithaal */this.set('me', 'super', { k }); for (let i = 0; i < 6; i++) this.at(.1 + i * .065, () => { land(3, true); snd.jab(n + i) }); this.at(.56, () => { land(k === 4 ? 4 : 2, true); then && then() }) }
  else this.at(.085, () => { land(k, true); then && then() });
 }
 ko(then) { this.at(.01, () => { this.slow = .5; this.set('him', 'ko'); then && then() }) }
 /* hij slaat: dead = jouw laatste hart */
 strike(dead, then) { const b = this.b; this.set('him', 'strike'); this.wind = 0; this.at(.1, () => { this.fx.push({ k: 'shot', b, t: this.t, d: .17 }); SFX.whip && SFX.whip() }); this.at(.27, () => { const x = this.mx, y = this.fl_ - this.K * 24; this.star(x, y, this.K * 18, '#ff5a74'); this.ring(x, y, this.K * 30, '#ff2a4d', .4, 6); this.boom(x, y, 22, this.K * 120, ['#fff', '#ffb0c0', '#ff2a4d', '#7a0020']); this.flash('#ff1a3a', .55, .16); this.stop = dead ? .34 : .12; this.shake(dead ? 1 : .6, -this.K * 8); if (dead) this.slow = .55; this.set('me', dead ? 'dead' : 'hurt'); snd.ouch(); then && then() }) }
 tick(rd) {
  if (this.fl && (this.fl.t += rd) > this.fl.d) this.fl = null; this.shk = Math.max(0, this.shk - rd * 2.4); this.kx *= Math.exp(-rd * 16); this.ky *= Math.exp(-rd * 16);
  if (this.stop > 0) { this.stop -= rd; return 0 } let dt = Math.min(.05, rd); if (this.slow > 0) { this.slow -= rd; dt *= .28 } this.t += dt;
  for (let i = 0; i < this.q.length; i++)if (this.q[i][0] <= this.t) { const f = this.q.splice(i, 1)[0][1]; i--; f(); if (this.stop > 0) break }
  for (let i = this.P.length - 1; i >= 0; i--) { const p = this.P[i]; p.a += dt; if (p.a > p.l) { this.P.splice(i, 1); continue } p.vy += p.g * dt; p.vx *= p.dr; p.vy *= p.dr; p.x += p.vx * dt; p.y += p.vy * dt } return dt
 }
 off() { const z = calm() ? 0 : this.shk * this.shk * this.K * 5; return [rr(-z, z) + this.kx, rr(-z, z) + this.ky] }
 arena(c, W, H, S) { const w = Math.ceil(W / S), h = Math.ceil(H / S); if (!this.lo || this.lo.width !== w || this.lo.height !== h) { this.lo = mk(w, h); this.lc = this.lo.getContext('2d') } if (!this.at0 || performance.now() - this.at0 > 30) { this.at0 = performance.now(); const l = this.lc; l.setTransform(1, 0, 0, 1, 0, 0); l.globalAlpha = 1; l.globalCompositeOperation = 'source-over'; l.fillStyle = '#07030f'; l.fillRect(0, 0, w, h); const fl = this.fl_ / S; TWR.arena(l, this.b, w, Math.round(fl / .8), this.t, .8) } c.imageSmoothingEnabled = false; c.drawImage(this.lo, 0, 0, w * S, h * S) }
 draw(c) {
  const t = this.t, { K, B, me, him, mx, hx } = this, F = this.fl_, u = t - him.t, v = t - me.t; c.imageSmoothingEnabled = false;
  /* baas */
  let x = hx, y = F + Math.sin(t * 3.2) * 1, rot = 0, sx = 1, sy = 1, ps = 0, wh = 0, al = 1, z = 1;
  if (him.s === 'in') { const a = ei(Q(u, 0, .24)), l = Q(u, .24, .42); y = mix(-B * 20, F, a); if (a >= 1) { const q = Math.sin(l * Math.PI) * .2; sy = 1 - q; sx = 1 + q } ps = u > .5 && u < 1.1 ? 1 : 0 }
  else if (him.s === 'hurt') { const d = [.18, .3, .42, .12, .5][him.k || 0], a = Q(u, 0, d), q = Math.sin(a * Math.PI) * (1 - a * .4), f = [5, 11, 20, 7, 22][him.k || 0]; x += q * f * B; rot = q * [.06, .14, .24, .08, .3][him.k || 0]; sy = 1 - q * .08; ps = 2; wh = u < .05 ? 1 : 0; if (a >= 1) this.set('him', 'idle') }
  else if (him.s === 'strike') { const a = Q(u, 0, .1), b = Q(u, .1, .2), d = Q(u, .2, .42); x += -B * 6 * a * (1 - b) * -1 - Math.sin(Math.min(1, b) * Math.PI / 2) * (1 - io(d)) * B * 26; rot = -.16 * b * (1 - d); ps = u < .3 ? 1 : 0; if (d >= 1) this.set('him', 'idle') }
  else if (him.s === 'ko') { const a = Q(u, 0, .62), W = this.w; x = mix(hx, this.x + W * .93, a); y = F - B * 30 - Math.sin(a * Math.PI * .62) * (F * .62) + B * 30 * (1 - a); rot = a * 11; z = 1 - a * .93; ps = 2; if (a >= 1) { al = 0; if (!him.tw) { him.tw = 1; this.fx.push({ k: 'twk', x, y: y - B * 2, t, d: .5 }); tone(1568, .3, 'sine', .08); tone(2349, .5, 'sine', .07, null, .08) } } }
  else if (him.s === 'win') { const a = Math.abs(Math.sin(t * 7)); y -= a * B * 7; ps = 1; sy = 1 + a * .04 } else if (him.s === 'off') al = 0;
  else { /* hij haalt uit: steeds wilder naarmate de tijd opraakt */const w = this.wind; if (w > 0) { const q = w * w; x += calm() ? 0 : rr(-1, 1) * q * B * 1.5; sy = 1 + Math.sin(t * (8 + w * 22)) * .02 * (1 + w * 2); ps = w > .55 ? 1 : 0 } else sy = 1 + Math.sin(t * 3.2) * .012 }
  const shd = (X0, y0, r) => { c.fillStyle = 'rgba(4,0,14,.5)'; c.beginPath(); c.ellipse(X0, F + 2, Math.max(2, r * cl(1 - (F - y0) / (F * .7), .2, 1)), Math.max(1, r * .16), 0, 0, 7); c.fill() };
  if (al) shd(x, y, B * 32);
  /* jij */
  let px = mx, py = F, f = 0, o = { a: 1 }, tr = 0; const near = hx - B * 27 - K * 9;
  if (me.s === 'in') { const a = eo(Q(v, 0, .3)); px = mix(this.x - K * 30, mx, a); f = v < .3 ? 5 : 1 }
  else if (me.s === 'dash') { const a = Q(v, 0, .085), b = Q(v, .19, .36); px = mix(mx, near, ei(a) * (1 - io(b))); f = a < .6 ? 1 : b < .35 ? me.p : 1; tr = a > 0 && b < .2 ? 1 : 0; if (b >= 1) this.set('me', 'idle') }
  else if (me.s === 'super') { const a = Q(v, 0, .08), b = Q(v, .74, .92); px = mix(mx, near + Math.sin(v * 60) * K * 2, a * (1 - io(b))); py = F - (v > .5 && v < .74 ? Math.sin(Q(v, .5, .74) * Math.PI) * K * 12 : 0); f = v > .5 ? (b > 0 ? 1 : 4) : [2, 5, 4][(v / .065 | 0) % 3]; tr = 1; if (b >= 1) this.set('me', 'idle') }
  else if (me.s === 'hurt') { const a = Q(v, 0, .4), q = Math.sin(a * Math.PI); px -= q * K * 15; f = 6; o.rot = -q * .3; if (v < .06) { o.tint = '#fff'; o.op = 'source-atop' } if (a >= 1) this.set('me', 'idle') }
  else if (me.s === 'dead') { const a = Q(v, 0, .55), b = Q(v, .55, .8); px = mix(mx, this.x + K * 17, eo(a)); py = F - Math.sin(a * Math.PI) * K * 26 - Math.sin(b * Math.PI) * K * 5; o.rot = -1.5 * eo(a); py -= K * 6 * a; f = 6 }
  else if (me.s === 'win') { f = 7; py -= Math.abs(Math.sin(t * 6.5)) * K * 5 }
  else { f = this.me.low ? 1 : 0; py += Math.sin(t * 4.4 + 1) * .9; px += Math.sin(t * 2.2) * K * .5 }
  shd(px, py, K * 20);
  const boss = () => { if (!al) return; c.save(); c.translate(Math.round(x), Math.round(y)); if (him.s === 'ko') { c.translate(0, -B * 30 * z); c.rotate(rot); c.translate(0, B * 37 * z) } else c.rotate(rot); c.scale(sx * z, sy * z); const im = wh ? white(this.b, ps) : TWR.spr(this.b, ps, him.s === 'idle' && Math.sin(t * 3.2) > 0 ? 1 : 0); if (this.wind > .6 && him.s === 'idle' && !calm()) { c.globalAlpha = (this.wind - .6) * 1.1 * (.6 + .4 * Math.sin(t * 30)); c.drawImage(white(this.b, ps), -B * 37.5, -B * 76.5, B * 75, B * 78); c.globalAlpha = 1 } c.drawImage(im, -B * 36, -B * 75, B * 72, B * 75); c.restore() };
  const king = () => { if (tr && !calm()) for (let i = 3; i > 0; i--)xKing(c, X.col(), f, px - i * K * 7, py, K, { a: .14 * (4 - i) }); xKing(c, X.col(), f, px, py, K, o) };
  if (him.s === 'strike') { king(); boss() } else { boss(); king() }
  if (me.s === 'dead' && v > .7) this.dizzy(c, px + K * 14, py - K * 4, K * 9, t); if (him.s === 'idle' && this.wind > .78 && (t * 9 | 0) % 2) T(c, '!', hx - B * 2, F - B * 88, B * 15, '#ff3a5a', 'center', 1);
  this.over(c)
 }
 dizzy(c, x, y, r, t) { for (let i = 0; i < 4; i++) { const a = t * 5 + i * 1.57, X0 = x + Math.cos(a) * r, Y = y + Math.sin(a) * r * .35, s = this.K * 1.3; c.fillStyle = '#ffe066'; c.fillRect(X0 - s, Y - s / 3, s * 2, s * .7); c.fillRect(X0 - s / 3, Y - s, s * .7, s * 2) } }
 over(c) {
  const t = this.t, { K, B } = this;
  for (const p of this.P) { const k = p.a / p.l, s = Math.max(1, p.s * (1 - k * .55)); c.globalAlpha = k > .7 ? (1 - k) / .3 : 1; c.fillStyle = p.c[Math.min(p.c.length - 1, k * p.c.length | 0)]; c.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), Math.ceil(s), Math.ceil(s)) } c.globalAlpha = 1;
  this.fx = this.fx.filter(e => t - e.t < e.d); for (const e of this.fx) {
   const u = (t - e.t) / e.d;
   if (e.k === 'star') { c.save(); c.translate(e.x, e.y); c.rotate(e.a); const r = e.r * (.6 + eo(u) * .6); for (const [m, k] of [[1, e.c], [.62, '#ffe066'], [.34, '#fff']]) { c.fillStyle = k; c.beginPath(); for (let i = 0; i < 16; i++) { const R = r * m * (i % 2 ? .42 : 1) * (1 - u * .5), a = i * TAU / 16; c.lineTo(Math.cos(a) * R, Math.sin(a) * R) } c.fill() } c.restore() }
   else if (e.k === 'ring') { c.globalAlpha = 1 - u; c.strokeStyle = e.c; c.lineWidth = Math.max(1, e.w * (1 - u)); c.beginPath(); c.arc(e.x, e.y, e.r * eo(u), 0, 7); c.stroke(); c.globalAlpha = 1 }
   else if (e.k === 'twk') { const r = Math.sin(u * Math.PI) * B * 12; c.fillStyle = '#fff'; c.fillRect(e.x - r, e.y - 1.5, r * 2, 3); c.fillRect(e.x - 1.5, e.y - r, 3, r * 2); c.save(); c.translate(e.x, e.y); c.rotate(u * 2); c.fillRect(-r * .3, -r * .3, r * .6, r * .6); c.restore() }
   else if (e.k === 'txt') { const a = u < .14 ? 1.9 - u / .14 * .9 : 1; c.save(); c.globalAlpha = u > .75 ? (1 - u) / .25 : 1; c.translate(e.x, e.y - (e.up == null ? 26 : e.up) * eo(u)); c.rotate(e.r || 0); c.scale(a, a); T(c, e.s, 0, 0, e.z, e.g ? grad(c, 0, e.z, e.g) : e.c, 'center', e.f); c.restore() }
   else if (e.k === 'shot') this.shot(c, e.b, u) }
 }
 /* elke baas gooit met iets anders */
 shot(c, b, u) { const { K, B } = this, x0 = this.hx - B * 24, y0 = this.fl_ - B * 44, x1 = this.mx + K * 6, y1 = this.fl_ - K * 24, x = mix(x0, x1, u), y = mix(y0, y1, u) - Math.sin(u * Math.PI) * B * 9, s = B * 1.15, px = (a, d, w, h, k) => { c.fillStyle = k; c.fillRect(Math.round(x + a * s), Math.round(y + d * s), Math.ceil(w * s), Math.ceil(h * s)) };
  for (let i = 1; i < 5; i++) { const q = Math.max(0, u - i * .07), X0 = mix(x0, x1, q), Y = mix(y0, y1, q) - Math.sin(q * Math.PI) * B * 9, r = (7 - i) * s * 1.2; c.globalAlpha = .5 - i * .1; c.fillStyle = TWB[b].c; c.fillRect(X0 - r / 2, Y - r / 2, r, r) } c.globalAlpha = 1;
  if (b === 1) { px(-7, -6, 14, 12, '#a01808'); px(-6, -7, 12, 14, '#ff4a1a'); px(-4, -5, 9, 10, '#ffb02a'); px(-2, -3, 5, 6, '#fff3b0') } else if (b === 2) { /* hoefijzer */c.save(); c.translate(x, y); c.rotate(u * 14); c.strokeStyle = '#1a0d06'; c.lineWidth = s * 5.5; c.beginPath(); c.arc(0, 0, s * 6, .6, 5.7); c.stroke(); c.strokeStyle = '#d8dce8'; c.lineWidth = s * 3; c.stroke(); c.restore() } else if (b === 3) { c.fillStyle = '#0c1830'; c.beginPath(); c.arc(x, y, s * 9, 0, 7); c.fill(); c.fillStyle = '#5a8ad0'; c.beginPath(); c.arc(x, y, s * 7.6, 0, 7); c.fill(); c.fillStyle = '#a8ccff'; c.fillRect(x - s * 4, y - s * 5, s * 4, s * 3) } else if (b === 4) { px(-7, -4, 14, 9, '#0c4a1a'); px(-6, -5, 12, 9, '#4af04a'); px(-3, -4, 4, 3, '#eaffd0'); px(5, 2, 5, 4, '#2ac02a') } else if (b === 5) { c.save(); c.translate(x, y); c.rotate(u * 16); for (const [a, k] of [[1, '#3a2206'], [.78, '#ffc42e']]) { c.fillStyle = k; for (let i = 0; i < 4; i++) { c.rotate(.785); c.fillRect(-s * 9 * a, -s * 2.2 * a, s * 18 * a, s * 4.4 * a) } c.beginPath(); c.arc(0, 0, s * 6.5 * a, 0, 7); c.fill() } c.fillStyle = '#3a2206'; c.fillRect(-s * 2, -s * 2, s * 4, s * 4); c.restore() } else if (b === 6) { px(-8, -7, 16, 14, '#08030f'); px(-6, -6, 12, 12, '#2a0e54'); px(-4, -3, 3, 3, '#ff2f45'); px(2, -3, 3, 3, '#ff2f45') } else { /* vuist */const k = TWB[b].pal; px(-9, -7, 18, 14, '#0c0418'); px(-8, -6, 16, 12, k[1]); px(-8, -6, 16, 4, k[2]); px(-8, -3, 4, 2, k[3]); px(-8, 1, 4, 2, k[3]) } }
}

/* ================= HET BORD ================= */
class Board {
 constructor() { this.P = []; this.cr = []; this.sel = null; this.L = []; this.lock = true; this.hint = null; this.t = 0; this.fx = []; this.drag = null; this.cur = null }
 size(x, y, s, R, b) { const k = [x, y, s, R, b].join(); if (k === this.k) return; Object.assign(this, { k, x, y, s, q: s / 8, R, b }); this.bg = null }
 /* vaste laag: lijst in de kleur van de baas en velden met een lichte bovenrand */
 base() { const { s, R, q } = this, p = Math.max(7, s * .022), m = this.bg = mk((s + p * 2 + 8) * R, (s + p * 2 + 8) * R), c = m.getContext('2d'), col = TWB[this.b].c, pal = TWB[this.b].pal; m.p = p + 4; c.scale(R, R); c.translate(p + 4, p + 4); const r = (x, y, w, h, k) => { c.fillStyle = k; c.fillRect(x, y, w, h) }; r(-p - 4, -p - 4, s + p * 2 + 8, s + p * 2 + 8, '#000'); r(-p, -p, s + p * 2, s + p * 2, pal[1]); r(-p, -p, s + p * 2, p * .45, col); r(-p, -p, p * .45, s + p * 2, col); r(-3, -3, s + 6, s + 6, '#05020c');
  for (let j = 0; j < 8; j++)for (let i = 0; i < 8; i++) { const d = (i + j) % 2; r(i * q, j * q, q + .5, q + .5, d ? '#211f30' : '#454459'); r(i * q, j * q, q + .5, Math.max(2, q * .06), d ? '#2b293d' : '#53526a'); r(i * q, (j + 1) * q - Math.max(1, q * .045), q + .5, Math.max(1, q * .045), d ? '#191824' : '#39384b'); for (let n = 0; n < 5; n++) { const v = Math.sin(i * 91.7 + j * 47.3 + n * 13.1) * 9999, w = Math.sin(i * 17.3 + j * 71.9 + n * 29.7) * 9999; r(i * q + (v - Math.floor(v)) * q * .86, j * q + (w - Math.floor(w)) * q * .8 + 2, q * .09, q * .05, d ? '#29273a' : '#4e4d64') } } }
 X(i) { return this.x + (i + .5) * this.q } Y(j) { return this.y + (j + .5) * this.q }
 xy(s) { const [i, j] = sq(s); return [this.X(i), this.Y(j)] }
 read(fen) { const o = []; fen.split(' ')[0].split('/').forEach((r, j) => { let i = 0; for (const c of r) { if (c > '0' && c < '9') i += +c; else o.push({ k: (c < 'a' ? 'w' : 'b') + c.toLowerCase(), i: i++, j }) } }); return o }
 /* nieuwe stelling; de golf loopt vanaf het veld van de klap over het bord */
 show(fen, from) { const o = from ? sq(from) : [3.5, 9], N = this.read(fen); this.old = this.P.map(p => ({ ...p })); this.P = N; this.wv = { i: o[0], j: o[1], t: this.t, v: from ? 30 : 34 }; this.sel = null; this.L = []; this.hint = null; this.mv = null; this.drag = null; return Math.max(...N.map(p => Math.hypot(p.i - o[0], p.j - o[1]))) / this.wv.v + .14 }
 put(fen) { this.P = this.read(fen); this.wv = null; this.old = null; this.sel = null; this.L = []; this.drag = null }
 pick(g, s) { const p = s && g.get(s); if (p && p.color === 'w' && g.turn() === 'w') { this.sel = s; this.L = g.moves({ square: s, verbose: true }); this.up = this.t; return true } this.sel = null; this.L = []; return false }
 /* stuk laten lopen; then() op het moment dat het neerkomt */
 move(a, b, d, then, o = {}) { const [i, j] = sq(a), [x, y] = sq(b), p = this.P.find(p => p.i === i && p.j === j); if (!p) { then && then(); return } this.mv = { p, a: [i, j], b: [x, y], t: this.t, d, then, o }; this.sel = null; this.L = []; this.hint = null }
 tick(dt) { this.t += dt; const m = this.mv; if (m && this.t - m.t >= m.d) { this.mv = null; const n = this.P.findIndex(p => p !== m.p && p.i === m.b[0] && p.j === m.b[1]); m.took = n >= 0 ? this.P.splice(n, 1)[0] : null; m.p.i = m.b[0]; m.p.j = m.b[1]; if (m.o.pr) m.p.k = m.p.k[0] + m.o.pr; m.p.ld = this.t; m.then && m.then(m.took) } this.cr = this.cr.filter(c => this.t - c.t < 1.1) }
 thump(s, v) { const [i, j] = sq(s); this.th = { i, j, t: this.t, v }; if (v > .5) this.cr.push({ i, j, t: this.t, a: Math.random() * 6 }) }
 at(x, y) { const i = Math.floor((x - this.x) / this.q), j = Math.floor((y - this.y) / this.q); return i >= 0 && j >= 0 && i < 8 && j < 8 ? nm(i, j) : null }
 pc(c, k, x, y, z, o = {}) { const s = this.q * .98 * z, m = piece(k, this.q * .98 * this.R, o.gl, o.wh); if (!m) return; c.save(); c.translate(x, y); if (o.r) c.rotate(o.r); if (o.a != null) c.globalAlpha *= o.a; if (o.sh !== 0) { c.fillStyle = 'rgba(0,0,0,.42)'; c.beginPath(); c.ellipse(0, this.q * .37 + (o.l || 0), this.q * .3 * (o.l ? .8 : 1), this.q * .09, 0, 0, 7); c.fill() } const g = s * (1 + 2 * m.p); c.drawImage(m, -g / 2 * (o.sx || 1), -g / 2 * (o.sy || 1) + (o.dy || 0), g * (o.sx || 1), g * (o.sy || 1)); c.restore() }
 draw(c, o = {}) {
  if (!this.bg) this.base(); const { q, t, bg } = this, big = bg.p * 2 + this.s; c.imageSmoothingEnabled = false; c.drawImage(bg, this.x - bg.p, this.y - bg.p, big, big);
  const box = (i, j, k, a) => { c.globalAlpha = a; c.fillStyle = k; c.fillRect(this.x + i * q, this.y + j * q, q, q); c.globalAlpha = 1 };
  for (const k of this.cr) { const u = (t - k.t) / 1.1; c.save(); c.globalAlpha = (1 - u) * .9; c.translate(this.X(k.i), this.Y(k.j)); c.rotate(k.a); c.strokeStyle = '#05020c'; c.lineWidth = Math.max(2, q * .05); c.beginPath(); for (let n = 0; n < 7; n++) { const a = n * .9 + Math.sin(n * 7) * .3, r = q * (.55 + .5 * Math.abs(Math.sin(n * 5.1))); c.moveTo(0, 0); c.lineTo(Math.cos(a) * r * .5 + Math.sin(n * 3) * q * .07, Math.sin(a) * r * .5); c.lineTo(Math.cos(a + .12) * r, Math.sin(a + .12) * r) } c.stroke(); c.restore() }
  if (this.last) for (const s of this.last) { const [i, j] = sq(s); box(i, j, o.col || '#8a5aff', .2) }
  const h = this.hint; if (h && !this.mv) { const [i, j] = sq(h.a), pu = .5 + .5 * Math.sin(t * 7); box(i, j, '#ffd23a', .28 + .3 * pu); if (h.b) { const [x, y] = sq(h.b); box(x, y, '#ff3a5a', .3 + .3 * pu) } }
  if (this.sel) { const [i, j] = sq(this.sel); box(i, j, '#ffd23a', .4); for (const m of this.L) { const [x, y] = sq(m.to), X0 = this.X(x), Y = this.Y(y), z = bk(Q(t - this.up, 0, .12)); if (m.captured) { const e = q * .5 - 2, l = q * .24, w = Math.max(3, q * .075); c.fillStyle = '#ff4a5e'; for (const a of [-1, 1]) for (const b of [-1, 1]) { c.fillRect(a < 0 ? X0 - e : X0 + e - l, b < 0 ? Y - e : Y + e - w, l, w); c.fillRect(a < 0 ? X0 - e : X0 + e - w, b < 0 ? Y - e : Y + e - l, w, l) } } else { const r = q * .15 * z; c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(X0 - r, Y - r + 2, r * 2, r * 2); c.fillStyle = '#ffe066'; c.fillRect(X0 - r, Y - r, r * 2, r * 2) } } }
  if (this.cur) { const [i, j] = sq(this.cur); c.strokeStyle = '#3ad8ff'; c.lineWidth = 3; c.strokeRect(this.x + i * q + 2, this.y + j * q + 2, q - 4, q - 4) }
  o.under && o.under(c);
  const wv = this.wv, rad = wv ? (t - wv.t) * wv.v : 99, M = this.mv, sel = this.sel && sq(this.sel), th = this.th, tu = th ? t - th.t : 9;
  if (wv && rad < 14) for (let j = 0; j < 8; j++)for (let i = 0; i < 8; i++) { const d = Math.hypot(i - wv.i, j - wv.j) - rad; if (Math.abs(d) < 1.1) box(i, j, '#fff', (1.1 - Math.abs(d)) * .3) }
  const body = (p, o2) => { let x = this.X(p.i), y = this.Y(p.j) - q * .05, z = 1, l = 0, sxx = 1, syy = 1; if (tu < .34 && !(p.i === th.i && p.j === th.j)) { const d = Math.hypot(p.i - th.i, p.j - th.j), e = Q(tu, d * .022, d * .022 + .17); l = Math.sin(e * Math.PI) * q * .34 * th.v / Math.max(1, d * .5) } if (p.ld != null && t - p.ld < .16) { const e = Math.sin(Q(t - p.ld, 0, .16) * Math.PI) * .22; syy = 1 - e; sxx = 1 + e } if (o.beat) { const e = Math.max(0, Math.sin(t * 7.6 + (p.i + p.j) * .5)); l += e * q * .07 } this.pc(c, p.k, x, y - l, z, { l, sx: sxx, sy: syy, dy: q * .49 * (1 - syy), ...o2 }) };
  if (wv && this.old) { for (const p of this.old) { const d = Math.hypot(p.i - wv.i, p.j - wv.j) - rad; if (d > 0) body(p); else if (d > -3.2) { const u = -d / 3.2; this.pc(c, p.k, this.X(p.i), this.Y(p.j) - u * q * .9, 1 - u * .5, { a: 1 - u, sh: 0, r: u * (p.i < wv.i ? -1 : 1) * .7 }) } } if (rad > 15) this.old = null }
  for (const p of this.P.slice().sort((a, b) => a.j - b.j)) { if (M && p === M.p || p.hid) continue; if (wv) { const d = rad - Math.hypot(p.i - wv.i, p.j - wv.j); if (d < 0) continue; if (d < 4) { const u = d / 4, e = bk(u); this.pc(c, p.k, this.X(p.i), this.Y(p.j) - q * .05 - (1 - u) * q * .5, .5 + .5 * e, { a: u, l: (1 - u) * q * .5 }); continue } } if (sel && p.i === sel[0] && p.j === sel[1]) { if (this.drag) continue; const e = eo(Q(t - this.up, 0, .1)), b = Math.abs(Math.sin(t * 6)) * q * .03; this.pc(c, p.k, this.X(p.i), this.Y(p.j) - q * .05 - e * q * .13 - b, 1 + e * .1, { gl: '#ffd23a', l: e * q * .13 + b }); continue } const hp = h && h.a === nm(p.i, p.j) && !this.mv; body(p, hp ? { gl: '#ffd23a' } : p.gl ? { gl: p.gl } : null) }
  if (M) { const u = Q(t, M.t, M.t + M.d), e = M.o.soft ? io(u) : ei(u) * .6 + u * .4, x0 = this.X(M.a[0]), y0 = this.Y(M.a[1]), x1 = this.X(M.b[0]), y1 = this.Y(M.b[1]); for (let k = calm() ? 0 : 4; k >= 0; k--) { const v = Math.max(0, e - k * .13), l = Math.sin(v * Math.PI) * q * (M.p.k[1] === 'n' ? .7 : .22); this.pc(c, M.p.k, mix(x0, x1, v), mix(y0, y1, v) - q * .05 - l, M.o.soft ? 1.04 : 1.14, { a: k ? .2 : 1, l, sh: k ? 0 : 1, gl: k || M.p.k[0] === 'b' ? null : '#ffd23a' }) } }
  if (this.drag && sel) { const p = this.P.find(p => p.i === sel[0] && p.j === sel[1]); if (p) { const s = this.at(this.drag.x, this.drag.y); if (s && this.L.some(m => m.to === s)) { const [i, j] = sq(s); box(i, j, '#ffe066', .45) } this.pc(c, p.k, this.drag.x, this.drag.y - q * (this.drag.tch ? .75 : .1), this.drag.tch ? 1.45 : 1.2, { gl: '#ffd23a', l: q * .5 }) } }
  o.over && o.over(c);
  if (h && h.hand && !this.sel && !this.mv) { const a = this.xy(h.a), b = this.xy(h.b), u = (t % 1.5) / 1.5, e = io(Q(u, .22, .62)), s = q * .075, x = mix(a[0], b[0], e), y = mix(a[1], b[1], e), d = u < .22 || u > .62 ? 1 - Math.sin(Q(u % .62, 0, .22) * Math.PI) * .14 : 1; c.globalAlpha = u > .9 ? (1 - u) / .1 : 1; c.drawImage(HAND, x - 5 * s * d, y + q * .04, 12 * s * d, 14 * s * d); c.globalAlpha = 1 }
  if (h && h.hand && this.sel) { const b = this.xy(h.b), s = q * .075, d = 1 - Math.abs(Math.sin(t * 5)) * .16; c.drawImage(HAND, b[0] - 5 * s * d, b[1] + q * .06, 12 * s * d, 14 * s * d) }
 }
}

return { Ring, Board, BX, FREE, BASE, mir, pos, deck, need, wear, T, grad, fitZ, head, snd, vo, rng, shuf, mk, HRT, HRT0, rows, calm, nf, cl, Q, mix, eo, ei, io, bk, rr, sq, nm, white, FIRE, DUST };
};
