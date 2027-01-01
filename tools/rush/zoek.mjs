// Zoekt stellingen voor K.O. RUSH: onze eigen engine speelt slordige potjes tegen zichzelf, en elke stelling met precies een
// gedwongen mat (in 1, 2 of 3) gaat in de lijst. Goud staat altijd onder en is aan zet.
// node zoek.mjs UIT.jsonl SEED SECONDEN
import fs from 'node:fs'; import { performance } from 'node:perf_hooks'; import { fileURLToPath } from 'node:url';
const src = fs.readFileSync(fileURLToPath(new URL('../../public/ko-engine.js', import.meta.url)), 'utf8').replace('return { load, go,', 'return { gen, make, undo, MV, bd, list, cnt, king, inCheck, attacked, uci, sqS, turn: () => stm, load, go,');
const mod = { exports: {} }; new Function('module', 'performance', src)(mod, performance); export const KO = mod.exports;
const { gen, make, undo, MV, bd, inCheck, king, load, go, uci } = KO;
/* zetten die mogen, op diepte p van het zetgeheugen */
export const legal = p => { const a = p * 256, z = gen(p, false), o = []; for (let i = a; i < z; i++) { const m = MV[i]; if (make(m)) { undo(); o.push(m) } } return o };
const none = p => { const a = p * 256, z = gen(p, false); for (let i = a; i < z; i++) if (make(MV[i])) { undo(); return false } return true };
export const mates = p => { const o = []; for (const m of legal(p)) { make(m); if (inCheck() && none(p + 1)) o.push(m); undo() } return o };
const hasMate = p => { const a = p * 256, z = gen(p, false); for (let i = a; i < z; i++) { const m = MV[i]; if (!make(m)) continue; const q = inCheck() && none(p + 1); undo(); if (q) return true } return false };
const ft = m => m & 16383; // van en naar, zonder promotiestuk
const uniq = L => new Set(L.map(ft)).size;
/* wint deze zet altijd met mat op de zet erna? geeft de antwoorden terug, of null */
const force2 = (m, p) => { make(m); const R = legal(p); let ok = R.length > 0; if (!ok) { undo(); return null } for (const r of R) { make(r); const h = hasMate(p + 1); undo(); if (!h) { ok = false; break } } undo(); return ok ? R : null };
const force3 = (m, p) => { make(m); const R = legal(p); let ok = R.length > 0; for (const r of R) { make(r); let h = hasMate(p + 1); if (!h) for (const q of legal(p + 1)) { make(q); const c = inCheck(); undo(); if (c && force2(q, p + 2)) { h = true; break } } undo(); if (!h) { ok = false; break } } undo(); return ok ? R : null };
/* stelling omdraaien zodat de speler wit is en onder staat; rokade en en passant weg */
export function norm(fen) { let [b, t] = fen.split(' '); if (t === 'b') b = b.split('/').reverse().map(r => [...r].map(c => c >= 'a' ? c.toUpperCase() : c.toLowerCase()).join('')).join('/'); return b + ' w - - 0 1' }
const PT = ' pnbrqk';
function facts(fen, m) { load(fen); const L = legal(0); let ch = 0; for (const q of L) { make(q); if (inCheck()) ch++; undo() } const a = m & 127, b = m >> 7 & 127, t = bd[a] & 7, pr = m >> 14 & 7, x = m >> 19 & 7; make(m); const k = king[1], dk = Math.max(Math.abs((k & 7) - (b & 7)), Math.abs((k >> 4) - (b >> 4))); undo(); return { n: L.length, ch, p: PT[t], pr, x, d: Math.max(Math.abs((a & 7) - (b & 7)), Math.abs((a >> 4) - (b >> 4))), dk } }
export function look(fen, stil) {
  if (!load(fen) || inCheck()) return null;
  const M = mates(0), N = [...fen.split(' ')[0]].filter(c => /[a-z]/i.test(c)).length;
  if (M.length) { if (uniq(M) > 1) return null; const m = M[0]; return { f: fen.split(' ')[0], s: [uci(m)], N, ...facts(fen, m) } }
  const L = legal(0); let hit = null, n = 0, R = null;
  /* mat in 2: de eerste zet moet de enige zijn die werkt. Eerst alleen de schaakzetten (snel), pas bij beet ook de stille zetten */
  const C = [], Q = []; for (const m of L) { make(m); (inCheck() ? C : Q).push(m); undo() }
  for (const m of C) { const r = force2(m, 1); if (r) { n++; hit = m; R = r; if (n > 1) return null } }
  if (n || stil) for (const m of Q) { const r = force2(m, 1); if (r) { n++; hit = m; R = r; if (n > 1) return null } }
  if (n === 1) {
    make(hit); const chk = inCheck(); let best = null; for (const r of R) { make(r); const q = mates(2); undo(); const v = (uniq(q) === 1 ? 10 : 0) + ((r >> 19 & 7) ? 3 : 0) + ((bd[r & 127] & 7) === 6 ? 1 : 0); if (!best || v > best.v) best = { v, r, q } } const rr = uci(best.r); make(best.r); const mm = uci(best.q[0]), one = uniq(best.q) === 1; undo(); undo();
    return { f: fen.split(' ')[0], s: [uci(hit), rr, mm], N, stil: chk ? 0 : 1, one: one ? 1 : 0, rn: R.length, ...facts(fen, hit) };
  }
  return null;
}
/* mat in 3 met alleen schaakzetten, daarna nagerekend met de engine */
export function look3(fen) {
  if (!load(fen) || inCheck()) return null; const L = legal(0), C = L.filter(m => { make(m); const c = inCheck(); undo(); return c }); let hit = null, n = 0, R = null;
  for (const m of C) { const r = force3(m, 1); if (r) { n++; hit = m; R = r; if (n > 1) return null } } if (n !== 1) return null;
  const g = go({ ms: 400, depth: 7, all: true }); if (!g) return null; const win = g.list.filter(([, v]) => v > KO.MATE - 8).map(x => x[0].slice(0, 4)); if (new Set(win).size > 1) return null;
  /* het taaiste antwoord: nog steeds precies een vervolg */
  load(fen); make(hit); let best = null; for (const r of R) { make(r); if (hasMate(2)) { undo(); continue } const q = legal(2).filter(x => force2(x, 3)); if (uniq(q) === 1) { const R2 = force2(q[0], 3); make(q[0]); let b2 = null; for (const r2 of R2) { make(r2); const mm = mates(4); undo(); const v = (uniq(mm) === 1 ? 5 : 0) + ((r2 >> 19 & 7) ? 2 : 0); if (!b2 || v > b2.v) b2 = { v, r2: uci(r2), mm: uci(mm[0]) } } const q0 = uci(q[0]); undo(); const v = ((r >> 19 & 7) ? 3 : 0) + b2.v; if (!best || v > best.v) best = { v, s: [uci(r), q0, b2.r2, b2.mm] } } undo() } undo();
  return best ? { f: fen.split(' ')[0], s: [uci(hit), ...best.s], N: [...fen.split(' ')[0]].filter(c => /[a-z]/i.test(c)).length, ...facts(fen, hit) } : null;
}
/* het bord als fen teruglezen */
const fenOf = () => { let o = ''; for (let r = 7; r >= 0; r--) { let e = 0; for (let f = 0; f < 8; f++) { const p = bd[r * 16 + f]; if (!p) e++; else { if (e) { o += e; e = 0 } const c = PT[p & 7]; o += p > 8 ? c : c.toUpperCase() } } if (e) o += e; if (r) o += '/' } return o + (KO.turn() ? ' b - - 0 1' : ' w - - 0 1') };
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const [, , OUT, SEED, SEC] = process.argv, END = Date.now() + SEC * 1000; let s = +SEED * 7919 + 1; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647, seen = new Set(), c = [0, 0, 0, 0]; let games = 0; const out = fs.createWriteStream(OUT);
  while (Date.now() < END) {
    games++; let fen = ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR', 'rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR', '1nb1kbn1/pppppppp/8/8/8/8/PPPPPPPP/1NB1KBN1', 'rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNB1KBNR'][games % 4] + (games % 4 === 2 ? ' w - - 0 1' : ' w KQkq - 0 1'); const A = [rnd() * 190 + 30, rnd() * 190 + 30];
    for (let ply = 0; ply < 130 && Date.now() < END; ply++) {
      load(fen); const w = KO.turn(); const r = go({ ms: 12, depth: ply < 8 ? 2 : 3, spread: ply < 8 ? 120 : A[w] | 0, blunder: .25, rnd }); if (!r) break;
      load(fen); const m = legal(0).find(x => uci(x) === r.uci); if (!m) break; make(m); fen = fenOf(); undo(); if (ply < 12) continue;
      const q = norm(fen); if (seen.has(q)) continue; seen.add(q); let o = look(q, rnd() < .04); if (!o && rnd() < .5) o = look3(q); if (!o) continue; c[(o.s.length + 1) / 2]++; out.write(JSON.stringify(o) + '\n');
    }
  }
  out.end(() => { console.log('seed', SEED, 'potjes', games, 'mat in 1/2/3:', c[1], c[2], c[3]); process.exit() });
}
