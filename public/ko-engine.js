/* KING K.O. ENGINE: eigen schaakcomputer van CHECK ATTACK, zelf geschreven, zonder code van andere engines.
   Draait als Web Worker en verstaat het kleine stukje UCI dat het spel gebruikt:
   uci | isready | setoption name Skill Level value 0..20 | position fen <fen> | go movetime <ms> depth <n> [searchmoves ...]
   In Node (tests) geeft require() de functies los terug. Geen geschiedenis: herhaling telt alleen binnen het zoeken. */
'use strict';
const KO = (() => {
  /* bord: 0x88. stuk = type (1 pion 2 paard 3 loper 4 toren 5 dame 6 koning) + 8 voor zwart. a1 = 0, h8 = 119 */
  const bd = new Uint8Array(128), slot = new Uint8Array(128), list = [new Uint8Array(64), new Uint8Array(64)], cnt = [0, 0], king = [0, 0];
  let stm = 0, cast = 0, ep = -1, half = 0, full = 1, kLo = 0, kHi = 0, mg = 0, eg = 0, ph = 0;
  const N = [33, 31, 18, 14, -33, -31, -18, -14], B = [17, 15, -17, -15], R = [16, 1, -16, -1], K = [...B, ...R];
  const VM = [0, 88, 325, 340, 490, 980, 0], VE = [0, 112, 300, 322, 540, 990, 0], PHASE = [0, 0, 1, 1, 2, 4, 0], VAL = [0, 100, 320, 335, 510, 985, 20000];
  const MATE = 30000, INF = 32000;

  /* plaatswaarden uit formules: [stuk][veld] voor wit, zwart is gespiegeld */
  const PM = [], PE = [];
  for (let t = 0; t < 7; t++) {
    PM[t] = new Int16Array(128); PE[t] = new Int16Array(128);
    for (let s = 0; s < 128; s++) {
      if (s & 0x88) continue;
      const f = s & 7, r = s >> 4, cf = 3.5 - Math.abs(f - 3.5), cr = 3.5 - Math.abs(r - 3.5), c = cf + cr; // c: 0 hoek .. 6 midden
      let m = 0, e = 0;
      if (t === 1) { m = [0, 0, 2, 8, 16, 30, 55, 0][r] + (r > 1 && r < 5 ? (cf - 1) * 5 : 0); if (r === 1 && (f === 3 || f === 4)) m -= 16; if (r === 3 && (f === 3 || f === 4)) m += 12; e = [0, 0, 4, 14, 34, 66, 110, 0][r] }
      else if (t === 2) { m = c * 8 - 30 + (r > 3 && r < 6 ? 8 : 0) - (r === 0 ? 10 : 0); e = c * 7 - 26 }
      else if (t === 3) { m = c * 4 - 10 - (r === 0 ? 10 : 0) + (r === 1 && (f === 1 || f === 6) ? 12 : 0); e = c * 3 - 9 }
      else if (t === 4) { m = (r === 6 ? 18 : 0) + (r === 0 ? cf * 4 - 4 : -4); e = r === 6 ? 14 : 2 }
      else if (t === 5) { m = c * 2 - 6 - (r > 2 && r < 6 ? 4 : 0); e = c * 6 - 18 }
      else if (t === 6) { m = (r === 0 ? (f === 6 || f === 1 ? 34 : f === 7 || f === 0 || f === 2 ? 20 : -4) : -18 * r) - (r ? cf * 6 : 0); e = c * 11 - 34 }
      PM[t][s] = Math.round(m + VM[t]); PE[t][s] = Math.round(e + VE[t]);
    }
  }
  /* vaste pseudo-willekeurige sleutels voor het geheugen van al bekeken stellingen */
  let sd = 0x2c1b3c6d; const r32 = () => { sd ^= sd << 13; sd ^= sd >>> 17; sd ^= sd << 5; return sd | 0 };
  const zLo = new Int32Array(16 * 128).map(r32), zHi = new Int32Array(16 * 128).map(r32), cLo = new Int32Array(16).map(r32), cHi = new Int32Array(16).map(r32), eLo = new Int32Array(128).map(r32), eHi = new Int32Array(128).map(r32), tLo = r32(), tHi = r32();
  const castMask = new Uint8Array(128).fill(15); castMask[0] = 13; castMask[7] = 14; castMask[4] = 12; castMask[112] = 7; castMask[119] = 11; castMask[116] = 3;

  const put = (p, s) => { const c = p >> 3, t = p & 7; bd[s] = p; slot[s] = cnt[c]; list[c][cnt[c]++] = s; if (t === 6) king[c] = s; kLo ^= zLo[p * 128 + s]; kHi ^= zHi[p * 128 + s]; ph += PHASE[t]; if (c) { mg -= PM[t][s ^ 112]; eg -= PE[t][s ^ 112] } else { mg += PM[t][s]; eg += PE[t][s] } };
  const del = s => { const p = bd[s], c = p >> 3, t = p & 7, l = list[c], i = slot[s], q = l[--cnt[c]]; l[i] = q; slot[q] = i; bd[s] = 0; kLo ^= zLo[p * 128 + s]; kHi ^= zHi[p * 128 + s]; ph -= PHASE[t]; if (c) { mg += PM[t][s ^ 112]; eg += PE[t][s ^ 112] } else { mg -= PM[t][s]; eg -= PE[t][s] } };
  const hop = (a, b) => { const p = bd[a], c = p >> 3, t = p & 7, i = slot[a]; bd[a] = 0; bd[b] = p; slot[b] = i; list[c][i] = b; if (t === 6) king[c] = b; kLo ^= zLo[p * 128 + a] ^ zLo[p * 128 + b]; kHi ^= zHi[p * 128 + a] ^ zHi[p * 128 + b]; if (c) { mg += PM[t][a ^ 112] - PM[t][b ^ 112]; eg += PE[t][a ^ 112] - PE[t][b ^ 112] } else { mg += PM[t][b] - PM[t][a]; eg += PE[t][b] - PE[t][a] } };

  const sqN = s => s.charCodeAt(0) - 97 + (s.charCodeAt(1) - 49) * 16, sqS = s => String.fromCharCode(97 + (s & 7), 49 + (s >> 4));
  function load(fen) {
    const [b, t, c, e, h, n] = fen.trim().split(/\s+/);
    bd.fill(0); cnt[0] = cnt[1] = 0; kLo = kHi = mg = eg = ph = 0; king[0] = king[1] = -1;
    let r = 7, f = 0;
    for (const x of b) { if (x === '/') { r--; f = 0 } else if (x > '0' && x < '9') f += +x; else { const l = x.toLowerCase(); put(' pnbrqk'.indexOf(l) + (x === l ? 8 : 0), r * 16 + f); f++ } }
    stm = t === 'b' ? 1 : 0; cast = 0;
    /* door de events kan een recht in de stelling staan terwijl toren of koning weg is */
    if (c && bd[4] === 6) { if (c.includes('K') && bd[7] === 4) cast |= 1; if (c.includes('Q') && bd[0] === 4) cast |= 2 }
    if (c && bd[116] === 14) { if (c.includes('k') && bd[119] === 12) cast |= 4; if (c.includes('q') && bd[112] === 12) cast |= 8 }
    ep = e && e !== '-' ? sqN(e) : -1; half = +h || 0; full = +n || 1;
    if (ep >= 0 && bd[ep + (stm ? 16 : -16)] !== (stm ? 1 : 9)) ep = -1;
    kLo ^= cLo[cast]; kHi ^= cHi[cast]; if (ep >= 0) { kLo ^= eLo[ep]; kHi ^= eHi[ep] } if (stm) { kLo ^= tLo; kHi ^= tHi }
    return king[0] >= 0 && king[1] >= 0;
  }
  function attacked(s, by) {
    const o = by << 3, pd = by ? 16 : -16; let x = s + pd - 1; if (!(x & 0x88) && bd[x] === o + 1) return true; x = s + pd + 1; if (!(x & 0x88) && bd[x] === o + 1) return true;
    for (let i = 0; i < 8; i++) { x = s + N[i]; if (!(x & 0x88) && bd[x] === o + 2) return true }
    for (let i = 0; i < 8; i++) { const d = K[i]; x = s + d; if (x & 0x88) continue; if (bd[x] === o + 6) return true; while (!(x & 0x88)) { const p = bd[x]; if (p) { if (p === o + 5 || p === o + (i < 4 ? 3 : 4)) return true; break } x += d } }
    return false;
  }
  const inCheck = () => attacked(king[stm], stm ^ 1);

  /* zet = van | naar<<7 | promotie<<14 | soort<<17 (1 en passant, 2 rokade, 3 dubbele stap) | geslagen type<<19 */
  const MV = new Int32Array(256 * 128), SC = new Int32Array(256 * 128);
  function gen(ply, caps) {
    const base = ply * 256; let n = base; const us = stm, l = list[us], own = us << 3, dir = us ? -16 : 16, home = us ? 6 : 1, last = us ? 0 : 7;
    const add = (a, b, k, x) => { if (n < base + 256) MV[n++] = a | b << 7 | k << 17 | x << 19 }, prom = (a, b, x) => { for (let t = 5; t > 1; t--) if (n < base + 256 && (!caps || t === 5)) MV[n++] = a | b << 7 | t << 14 | x << 19 };
    for (let i = 0; i < cnt[us]; i++) {
      const s = l[i], t = bd[s] & 7;
      if (t === 1) {
        let x = s + dir; if (!(x & 0x88) && !bd[x]) { if (x >> 4 === last) prom(s, x, 0); else if (!caps) { add(s, x, 0, 0); if (s >> 4 === home && !bd[x + dir]) add(s, x + dir, 3, 0) } }
        for (let j = -1; j < 2; j += 2) { x = s + dir + j; if (x & 0x88) continue; const p = bd[x]; if (p && p >> 3 !== us) { if (x >> 4 === last) prom(s, x, p & 7); else add(s, x, 0, p & 7) } else if (x === ep && !p) add(s, x, 1, 1) }
      } else if (t === 2 || t === 6) {
        const D = t === 2 ? N : K; for (let j = 0; j < 8; j++) { const x = s + D[j]; if (x & 0x88) continue; const p = bd[x]; if (!p) { if (!caps) add(s, x, 0, 0) } else if (p >> 3 !== us) add(s, x, 0, p & 7) }
        if (t === 6 && !caps && cast & (us ? 12 : 3) && !attacked(s, us ^ 1)) { if (cast & (us ? 4 : 1) && !bd[s + 1] && !bd[s + 2] && !attacked(s + 1, us ^ 1)) add(s, s + 2, 2, 0); if (cast & (us ? 8 : 2) && !bd[s - 1] && !bd[s - 2] && !bd[s - 3] && !attacked(s - 1, us ^ 1)) add(s, s - 2, 2, 0) }
      } else { const a = t === 4 ? 4 : 0, z = t === 3 ? 4 : 8; for (let j = a; j < z; j++) { const d = K[j]; let x = s + d; while (!(x & 0x88)) { const p = bd[x]; if (p) { if (p >> 3 !== us) add(s, x, 0, p & 7); break } if (!caps) add(s, x, 0, 0); x += d } } }
    }
    return n;
  }
  const ST = new Int32Array(8 * 256); let sp = 0;
  function make(m) {
    const a = m & 127, b = m >> 7 & 127, pr = m >> 14 & 7, k = m >> 17 & 3, x = m >> 19 & 7, o = sp * 8; sp++;
    ST[o] = m; ST[o + 1] = cast; ST[o + 2] = ep; ST[o + 3] = half; ST[o + 4] = kLo; ST[o + 5] = kHi;
    const t = bd[a] & 7; half = t === 1 || x ? 0 : half + 1;
    if (ep >= 0) { kLo ^= eLo[ep]; kHi ^= eHi[ep]; ep = -1 }
    if (k === 1) del(b + (stm ? 16 : -16)); else if (x) del(b);
    if (pr) { del(a); put((stm << 3) + pr, b) } else hop(a, b);
    if (k === 2) { if (b > a) hop(b + 1, b - 1); else hop(b - 2, b + 1) } else if (k === 3) { ep = a + b >> 1; kLo ^= eLo[ep]; kHi ^= eHi[ep] }
    const c = cast & castMask[a] & castMask[b]; if (c !== cast) { kLo ^= cLo[cast] ^ cLo[c]; kHi ^= cHi[cast] ^ cHi[c]; cast = c }
    stm ^= 1; kLo ^= tLo; kHi ^= tHi;
    if (attacked(king[stm ^ 1], stm)) { undo(); return false } return true;
  }
  function undo() {
    const o = --sp * 8, m = ST[o], a = m & 127, b = m >> 7 & 127, pr = m >> 14 & 7, k = m >> 17 & 3, x = m >> 19 & 7; stm ^= 1;
    if (pr) { del(b); put((stm << 3) + 1, a) } else hop(b, a);
    if (k === 2) { if (b > a) hop(b - 1, b + 1); else hop(b + 1, b - 2) }
    if (k === 1) put((stm ^ 1) * 8 + 1, b + (stm ? 16 : -16)); else if (x) put((stm ^ 1) * 8 + x, b);
    cast = ST[o + 1]; ep = ST[o + 2]; half = ST[o + 3]; kLo = ST[o + 4]; kHi = ST[o + 5];
  }
  function pass() { const o = sp * 8; sp++; ST[o] = 0; ST[o + 2] = ep; ST[o + 3] = half; ST[o + 4] = kLo; ST[o + 5] = kHi; if (ep >= 0) { kLo ^= eLo[ep]; kHi ^= eHi[ep]; ep = -1 } half = 0; stm ^= 1; kLo ^= tLo; kHi ^= tHi }
  function unpass() { const o = --sp * 8; stm ^= 1; ep = ST[o + 2]; half = ST[o + 3]; kLo = ST[o + 4]; kHi = ST[o + 5] }

  /* waardering vanuit de speler die aan zet is, in honderdsten van een pion */
  const pf = [new Int8Array(10), new Int8Array(10)], far = [new Int8Array(10), new Int8Array(10)], PASS = [0, 4, 8, 20, 40, 75, 120, 0], SAFE = [0, 0, 6, 16, 32, 55, 85, 120, 160, 200, 240];
  function evaluate() {
    let m = mg, e = eg; const bishops = [0, 0], heavy = [0, 0], pawns = [0, 0], minor = [0, 0];
    for (let c = 0; c < 2; c++) { pf[c].fill(0); far[c].fill(c ? 0 : 7); const l = list[c]; for (let i = 0; i < cnt[c]; i++) { const s = l[i]; if ((bd[s] & 7) === 1) { const f = (s & 7) + 1, r = s >> 4; pf[c][f]++; pawns[c]++; if (c ? r > far[c][f] : r < far[c][f]) far[c][f] = r } } }
    for (let c = 0; c < 2; c++) {
      const l = list[c], sg = c ? -1 : 1, ek = king[c ^ 1], up = c ? -16 : 16, foe = c ^ 1; let mm = 0, ee = 0, zone = 0, hit = 0;
      for (let i = 0; i < cnt[c]; i++) {
        const s = l[i], t = bd[s] & 7, f = (s & 7) + 1, r = s >> 4, rr = c ? 7 - r : r;
        if (t === 1) {
          if (pf[c][f] > 1) { mm -= 6; ee -= 12 }
          if (!pf[c][f - 1] && !pf[c][f + 1]) { mm -= 9; ee -= 11 }
          else { const a = s + (c ? 17 : -17), b = s + (c ? 15 : -15); if (!(a & 0x88) && bd[a] === bd[s] || !(b & 0x88) && bd[b] === bd[s]) { mm += 6; ee += 4 } }
          let free = true; for (let g = f - 1; g <= f + 1 && free; g++) if (pf[foe][g] && g > 0 && g < 9) { for (let y = s + up + (g - f); !(y & 0x88); y += up) if (bd[y] === foe * 8 + 1) { free = false; break } }
          if (free) { let v = PASS[rr]; mm += v >> 1; const st = s + up, dk = Math.max(Math.abs((ek & 7) - f + 1), Math.abs((ek >> 4) - (st >> 4))), ok = Math.max(Math.abs((king[c] & 7) - f + 1), Math.abs((king[c] >> 4) - (st >> 4))); v += (dk - ok) * rr * 2; if (!(st & 0x88) && bd[st]) v = v * .6 | 0; ee += v }
          continue;
        }
        if (t === 6) { if (ph > 8) { let sh = 0; for (let j = -1; j < 2; j++) { const a = s + up + j, b = a + up; if (!(a & 0x88) && bd[a] === c * 8 + 1) sh += 11; else if (!(b & 0x88) && bd[b] === c * 8 + 1) sh += 6; const g = f + j; if (g > 0 && g < 9 && !pf[c][g]) sh -= 13 } mm += sh + (cast & (c ? 4 : 1) ? 10 : 0) + (cast & (c ? 8 : 2) ? 6 : 0) } continue }
        if (t < 4) minor[c]++; else heavy[c]++; if (t === 3) bishops[c]++;
        let mob = 0, near = 0; const D = t === 2 ? N : K, a = t === 4 ? 4 : 0, z = t === 3 ? 4 : 8;
        for (let j = a; j < z; j++) { let x = s + D[j]; while (!(x & 0x88)) { const p = bd[x], dx = (x & 7) - (ek & 7), dy = (x >> 4) - (ek >> 4); if (dx < 2 && dx > -2 && dy < 2 && dy > -2) near++; if (p) { if (p >> 3 !== c) mob++; break } mob++; if (t === 2) break; x += D[j] } }
        if (near) { zone += t === 5 ? 3 : t === 4 ? 2 : 1; hit++ }
        if (t === 2) { mm += (mob - 4) * 4; ee += (mob - 4) * 4; const p1 = s - up - 1, p2 = s - up + 1; if (rr > 3 && rr < 6 && (!(p1 & 0x88) && bd[p1] === c * 8 + 1 || !(p2 & 0x88) && bd[p2] === c * 8 + 1)) mm += 16 }
        else if (t === 3) { mm += (mob - 6) * 4; ee += (mob - 6) * 4 }
        else if (t === 4) { mm += (mob - 6) * 2; ee += (mob - 6) * 4; if (!pf[c][f]) mm += pf[foe][f] ? 11 : 22 }
        else { mm += mob - 12; ee += (mob - 12) * 2 }
      }
      if (hit > 1 && ph > 6) mm += SAFE[Math.min(10, zone)];
      if (bishops[c] > 1) { mm += 28; ee += 44 }
      m += sg * mm; e += sg * ee;
    }
    const p = Math.min(24, ph); let v = (m * p + e * (24 - p)) / 24;
    /* wint er iemand, dan moet de andere koning naar de rand en de eigen koning dichterbij */
    if (ph < 10 && Math.abs(v) > 350) { const w = v > 0 ? 0 : 1, k = king[w ^ 1], o = king[w], ed = Math.max(Math.abs((k & 7) * 2 - 7), Math.abs((k >> 4) * 2 - 7)) + Math.abs((k & 7) * 2 - 7) + Math.abs((k >> 4) * 2 - 7), di = Math.abs((k & 7) - (o & 7)) + Math.abs((k >> 4) - (o >> 4)); v += (w ? -1 : 1) * (ed * 4 + (14 - di) * 5) }
    /* zonder pionnen en maar een licht stuk voor: dat wint niet */
    const s = v > 0 ? 0 : 1; if (!pawns[s] && !heavy[s] && minor[s] < 2) v = 0; else if (!pawns[s] && heavy[s] === heavy[s ^ 1] && minor[s] - minor[s ^ 1] < 2) v /= 4;
    v = v * (100 - Math.min(half, 100) / 2) / 100;
    return (stm ? -v : v) + 10 | 0;
  }

  /* geheugen */
  const TB = 19, TS = 1 << TB, ttK = new Int32Array(TS), ttH = new Int32Array(TS), ttM = new Int32Array(TS), ttS = new Int16Array(TS), ttD = new Int8Array(TS), ttF = new Uint8Array(TS);
  const kill = new Int32Array(256), hist = new Int32Array(16 * 128), pvMove = new Int32Array(1);
  let nodes = 0, stop = false, tEnd = 0;
  const LMR = new Uint8Array(64 * 64); for (let d = 1; d < 64; d++) for (let i = 1; i < 64; i++) LMR[d * 64 + i] = Math.max(0, .55 + Math.log(d) * Math.log(i) / 2.2 | 0);
  const now = () => performance.now();
  const tick = () => { if ((++nodes & 1023) === 0 && now() > tEnd) stop = true };
  const scoreMoves = (a, z, tm, ply) => { for (let i = a; i < z; i++) { const m = MV[i], x = m >> 19 & 7, pr = m >> 14 & 7; SC[i] = m === tm ? 1e9 : x ? 1e7 + VAL[x] * 16 - (bd[m & 127] & 7) + (pr ? 9000 : 0) : pr ? 9e6 + pr : m === kill[ply * 2] ? 8e6 : m === kill[ply * 2 + 1] ? 7e6 : hist[bd[m & 127] * 128 + (m >> 7 & 127)] } };
  const pick = (i, z) => { let b = i; for (let j = i + 1; j < z; j++) if (SC[j] > SC[b]) b = j; const m = MV[b]; MV[b] = MV[i]; SC[b] = SC[i]; MV[i] = m; return m };

  function quiet(alpha, beta, ply) {
    tick(); if (stop) return 0;
    const chk = inCheck(); let best = -INF;
    if (ply > 100) return evaluate();
    if (!chk) { best = evaluate(); if (best >= beta) return best; if (best > alpha) alpha = best }
    const a = ply * 256, z = gen(ply, !chk); scoreMoves(a, z, 0, ply); const stand = best; let any = false;
    for (let i = a; i < z; i++) {
      const m = pick(i, z), x = m >> 19 & 7;
      if (!chk) {
        if (stand + VAL[x] + (m >> 14 & 7 ? 880 : 0) + 180 < alpha) continue;
        const t = bd[m & 127] & 7; if (VAL[t] > VAL[x] + 60 && t < 6) { const b = m >> 7 & 127, d = stm ? -16 : 16, p = (stm ^ 1) * 8 + 1; if (!(b + d - 1 & 0x88) && bd[b + d - 1] === p || !(b + d + 1 & 0x88) && bd[b + d + 1] === p) continue }
      }
      if (!make(m)) continue; any = true; const v = -quiet(-beta, -alpha, ply + 1); undo(); if (stop) return 0;
      if (v > best) { best = v; if (v > alpha) { alpha = v; if (v >= beta) break } }
    }
    return chk && !any ? ply - MATE : best;
  }
  function search(depth, alpha, beta, ply, nul) {
    if (ply > 100) return evaluate();
    if (half >= 100) return 0;
    for (let i = sp - 2, n = half; n > 1 && i >= 0; i -= 2, n -= 2) if (ST[i * 8 + 4] === kLo && ST[i * 8 + 5] === kHi) return 0;
    alpha = Math.max(alpha, ply - MATE); beta = Math.min(beta, MATE - ply - 1); if (alpha >= beta) return alpha;
    const chk = inCheck(); if (chk) depth++;
    if (depth <= 0) return quiet(alpha, beta, ply);
    tick(); if (stop) return 0;
    const pv = beta - alpha > 1, h = kLo & TS - 1; let tm = 0;
    if (ttK[h] === kLo && ttH[h] === kHi) { tm = ttM[h]; if (!pv && ttD[h] >= depth) { let v = ttS[h]; if (v > MATE - 200) v -= ply; else if (v < 200 - MATE) v += ply; const f = ttF[h]; if (f === 3 || f === 1 && v >= beta || f === 2 && v <= alpha) return v } }
    const ev = chk ? -INF : evaluate();
    if (!pv && !chk && Math.abs(beta) < MATE - 200) {
      if (depth < 5 && ev - 95 * depth >= beta) return ev;
      if (nul && depth > 2 && ev >= beta && ph > 2) { pass(); const v = -search(depth - 3 - (depth / 5 | 0), -beta, 1 - beta, ply + 1, false); unpass(); if (stop) return 0; if (v >= beta) return v > MATE - 200 ? beta : v }
    }
    if (!tm && depth > 5) depth--;
    const a = ply * 256, z = gen(ply, false); scoreMoves(a, z, tm, ply); let best = -INF, bm = 0, n = 0; const a0 = alpha;
    for (let i = a; i < z; i++) {
      const m = pick(i, z), x = m >> 19 & 7, calm = !x && !(m >> 14 & 7), hk = bd[m & 127] * 128 + (m >> 7 & 127);
      if (calm && n > 0 && !chk && !pv && best > 200 - MATE && depth < 5 && (ev + 110 * depth + 60 < alpha || n > 5 + depth * depth * 2)) continue;
      if (!make(m)) continue; n++; let v;
      if (n === 1) v = -search(depth - 1, -beta, -alpha, ply + 1, true);
      else {
        let r = 0; if (depth > 2 && n > 3 && calm && !chk) { r = LMR[Math.min(63, depth) * 64 + Math.min(63, n)]; if (pv) r--; if (SC[i] >= 7e6) r--; if (inCheck()) r--; r = Math.max(0, Math.min(r, depth - 2)) }
        v = -search(depth - 1 - r, -alpha - 1, -alpha, ply + 1, true);
        if (v > alpha && r) v = -search(depth - 1, -alpha - 1, -alpha, ply + 1, true);
        if (v > alpha && v < beta) v = -search(depth - 1, -beta, -alpha, ply + 1, true);
      }
      undo(); if (stop) return 0;
      if (v > best) { best = v; bm = m; if (v > alpha) { alpha = v; if (v >= beta) { if (calm) { if (kill[ply * 2] !== m) { kill[ply * 2 + 1] = kill[ply * 2]; kill[ply * 2] = m } hist[hk] = Math.min(5e6, hist[hk] + depth * depth); for (let j = a; j < i; j++) { const q = MV[j]; if (!(q >> 19 & 7)) { const k = bd[q & 127] * 128 + (q >> 7 & 127); hist[k] = Math.max(-5e6, hist[k] - depth * depth) } } } break } } }
    }
    if (!n) return chk ? ply - MATE : 0;
    let s = best; if (s > MATE - 200) s += ply; else if (s < 200 - MATE) s -= ply;
    if (ttK[h] !== kLo || ttH[h] !== kHi || depth >= ttD[h] - 2 || best < beta) { ttK[h] = kLo; ttH[h] = kHi; ttM[h] = bm || tm; ttS[h] = s; ttD[h] = depth; ttF[h] = best >= beta ? 1 : best > a0 ? 3 : 2 }
    return best;
  }
  const uci = m => sqS(m & 127) + sqS(m >> 7 & 127) + (m >> 14 & 7 ? ' pnbrq'[m >> 14 & 7] : '');

  /* spread: hoeveel (in honderdsten pion) de zet van de beste mag afwijken. Zo speelt een laag niveau menselijk slordig. */
  function go({ ms = 1000, depth = 64, only = null, spread = 0, blunder = 0, nap = 0, kk = 0, rnd = Math.random, info = null, all = false } = {}) {
    const t0 = now(); tEnd = t0 + ms; stop = false; nodes = 0; sp = 0; kill.fill(0); for (let i = 0; i < hist.length; i++) hist[i] >>= 3;
    const z = gen(0, false); let L = []; for (let i = 0; i < z; i++) { const m = MV[i]; if (make(m)) { undo(); if (!only || only.includes(uci(m))) L.push({ m, v: -INF, o: 0 }) } }
    if (!L.length) return null;
    for (const r of L) { make(r.m); r.o = -quiet(-INF, INF, 1); undo() } L.sort((a, b) => b.o - a.o);
    let done = L.map(r => ({ ...r, v: r.o })), dn = 0;
    const keep = all ? 600 : spread ? spread * 2 + 30 : 0;
    if (blunder && L.length > 3 && rnd() < blunder) depth = Math.min(depth, 1); // af en toe maar een zet vooruit kijken
    for (let d = 1; d <= depth && !stop; d++) {
      let best = -INF;
      for (let i = 0; i < L.length; i++) {
        const r = L[i]; make(r.m); let v; const lo = Math.max(-INF, best - keep);
        if (!i || keep) v = -search(d - 1, -INF, best === -INF ? INF : -lo, 1, true);
        else { v = -search(d - 1, -best - 1, -best, 1, true); if (v > best && !stop) v = -search(d - 1, -INF, -best, 1, true) }
        undo(); if (stop) break; r.v = v; r.n = d; if (v > best) best = v;
      }
      if (stop) { /* onaf: alleen gebruiken als de eerste zet al beter bekeken is */ const k = L.filter(r => r.n === d).sort((a, b) => b.v - a.v); if (!keep && k.length && k[0].v > done[0].v) done = [k[0], ...done.filter(x => x.m !== k[0].m)]; break }
      L.sort((a, b) => b.v - a.v); done = L.map(r => ({ ...r })); dn = d;
      if (info) info(d, done[0].v, nodes);
      if (Math.abs(best) > MATE - 200 && MATE - Math.abs(best) <= d) break;
      if (L.length === 1 && d > 4 && !all) break; // bij beoordelen wel doorrekenen
      if (now() - t0 > ms * .6) break;
    }
    let pickd = done[0];
    /* kk: wie nog mag rokeren loopt niet voor de lol met zijn koning, en rokeert graag */
    const walk = m => !kk || ph <= 12 || !(cast & (stm ? 12 : 3)) || (bd[m & 127] & 7) !== 6 ? 0 : (m >> 17 & 3) === 2 ? -spread * .6 : spread * 1.5;
    /* oog: staat het stuk daar op het eerste gezicht beter of slechter? Slordig is menselijk, een paard dat zomaar terug naar huis loopt niet */
    const e0 = spread ? evaluate() : 0, oog = m => { if (bd[m >> 7 & 127] || (bd[m & 127] & 7) < 2 || !make(m)) return 0; const e = -evaluate() - e0; undo(); return e };
    if (spread && done.length > 1 && done[0].v < MATE - 200) { let bs = -Infinity; for (const r of done) { if (r.v < done[0].v - spread * 2) continue; const s = r.v + spread * (rnd() + rnd()) - (r === done[0] ? 0 : walk(r.m) + (oog(r.m) < -8 ? spread * .8 : 0)); if (s > bs) { bs = s; pickd = r } } }
    /* nap: even niet opletten. Hij ziet de kans of het gevaar niet en doet een zet die er goed uitziet, maar nooit recht in een mat die hij al zag */
    if (nap && done.length > 3 && done[0].v < MATE - 200 && rnd() < nap) { const C = done.filter(r => r.v > done[0].v - 950 && r.v > 200 - MATE && !bd[r.m >> 7 & 127]), K = C.filter(r => oog(r.m) >= -8 && !walk(r.m)), N = K.length ? K : C; if (N.length) pickd = N[rnd() * N.length | 0] }
    return { list: all ? done.map(r => [uci(r.m), r.v]) : undefined, uci: uci(pickd.m), score: pickd.v, best: uci(done[0].m), bestScore: done[0].v, depth: dn, nodes, ms: now() - t0 };
  }
  function perft(d, ply = 0) { const a = ply * 256, z = gen(ply, false); let n = 0; for (let i = a; i < z; i++) { if (!make(MV[i])) continue; n += d > 1 ? perft(d - 1, ply + 1) : 1; undo() } return n }
  const clear = () => { ttK.fill(0); ttH.fill(0); hist.fill(0) };
  const check = () => [kLo, kHi, mg, eg, ph, cnt[0], cnt[1], bd.join('')].join();
  return { load, go, perft, evaluate, clear, check, MATE };
})();

/* niveau -20..20 naar slordigheid: 20 speelt altijd de beste zet, met in de opening een klein beetje afwisseling; onder nul let hij soms even niet op */
const koStyle = (skill, fullmove, only) => skill < 0 ? { spread: 181, blunder: .4, nap: only ? 0 : -skill / 20, kk: 1 } : skill >= 20 ? { spread: fullmove <= 5 && !only ? 12 : 0, blunder: 0 } : { spread: Math.round(175 * Math.pow(1 - skill / 20, 1.5)) + 6, blunder: .4 * Math.pow(1 - skill / 20, 2), kk: 1 };

if (typeof module !== 'undefined' && module.exports) module.exports = { ...KO, koStyle };
else {
  let skill = 20, fen = '', okPos = false;
  onmessage = e => {
    const l = String(e.data);
    if (l === 'uci') postMessage('uciok');
    else if (l === 'isready') postMessage('readyok');
    else if (l.startsWith('setoption name Skill Level value ')) skill = Math.max(-20, Math.min(20, +l.slice(33) || 0));
    else if (l.startsWith('position fen ')) { fen = l.slice(13); okPos = KO.load(fen) }
    else if (l.startsWith('judge ')) {
      /* zetbeoordeling: alle zetten met hun score, de beste eerst (mat telt als 10000) */
      const i = l.indexOf(' ', 6), ms = +l.slice(6, i) || 300, ok = KO.load(l.slice(i + 1)), r = ok && KO.go({ ms, all: true }), M = KO.MATE;
      postMessage('judge ' + JSON.stringify({ list: r ? r.list.map(([u, s]) => [u, Math.abs(s) > M - 200 ? Math.sign(s) * (10000 - (M - Math.abs(s))) : s]) : [] }));
    }
    else if (l.startsWith('deep ')) {
      /* dieper kijken naar een stelling: de beste zet en hoe die ervoor staat */
      const i = l.indexOf(' ', 5), ms = +l.slice(5, i) || 300, ok = KO.load(l.slice(i + 1)), r = ok && KO.go({ ms }), M = KO.MATE, s = r ? r.bestScore : 0;
      postMessage('deep ' + JSON.stringify(r ? { u: r.best, s: Math.abs(s) > M - 200 ? Math.sign(s) * (10000 - (M - Math.abs(s))) : s, d: r.depth } : {}));
    }
    else if (l.startsWith('go')) {
      const g = k => (l.match(new RegExp(k + ' (\\d+)')) || [])[1], sm = l.split(' searchmoves ')[1], only = sm ? sm.trim().split(/\s+/) : null;
      const r = okPos && KO.go({ ms: +g('movetime') || 1000, depth: +g('depth') || 64, only, ...koStyle(skill, +fen.split(' ')[5] || 1, only) });
      if (!r) return postMessage('bestmove (none)');
      const s = r.score, M = KO.MATE; postMessage('info depth ' + r.depth + ' score ' + (Math.abs(s) > M - 200 ? 'mate ' + (s > 0 ? Math.ceil((M - s) / 2) : -Math.floor((M + s) / 2) || -1) : 'cp ' + s) + ' nodes ' + r.nodes);
      postMessage('bestmove ' + r.uci);
    }
  };
}
