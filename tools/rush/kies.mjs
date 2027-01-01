// Maakt public/rush-data.js van de gevonden stellingen: dubbele en rommelige eruit, op moeilijkheid gesorteerd, per soort stuk.
// node kies.mjs            (leest ruw/*.jsonl)
import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const D = fileURLToPath(new URL('.', import.meta.url)), L = [], seen = new Set();
const flip = b => b.split('/').map(r => [...r].reverse().join('')).join('/');
for (const f of fs.readdirSync(D + 'ruw')) for (const l of fs.readFileSync(D + 'ruw/' + f, 'utf8').trim().split('\n')) { let o; try { o = JSON.parse(l) } catch (e) { continue } if (seen.has(o.f) || seen.has(flip(o.f))) continue; seen.add(o.f); L.push(o) }
const cnt = (b, c) => [...b].filter(x => x === c).length, V = { p: 1, n: 3, b: 3, r: 5, q: 9 };
/* rommel: te veel dames of stukken, of een koning die al helemaal kaal staat */
const ok = o => { const b = o.f; if (cnt(b, 'Q') > 2 || cnt(b, 'q') > 1 || cnt(b, 'N') > 2 || cnt(b, 'B') > 2 || cnt(b, 'R') > 2) return false; if (o.pr && o.pr !== 5) return false; if (o.s.length > 1 && o.stil && o.n > 34) return false; const w = [...b].filter(x => /[QRBNP]/.test(x)).length; return o.N >= 4 && o.N <= 27 && w >= 2 };
/* hoe moeilijk is het voor een mens: veel schaakjes en veel stukken = langer zoeken */
const hard = o => { const h = (o.s.length + 1) / 2; let d = o.ch * 1.1 + o.N * .32 + o.n * .05 + (o.d > 3 ? 1 : 0) + (o.p === 'n' ? 1.2 : o.p === 'b' ? .6 : 0) + (o.pr ? .8 : 0) + (o.x ? -1 : .6) + (o.dk > 2 ? .8 : 0); if (h > 1) d += (o.stil ? 5 : 0) + (o.one ? 0 : -1) + Math.min(4, (o.rn || 1)) * .7; return d };
const G = { m1: { p: [], n: [], b: [], r: [], q: [], k: [] }, m2: { p: [], n: [], b: [], r: [], q: [], k: [] }, m3: { a: [] } };
for (const o of L.filter(ok)) { const h = (o.s.length + 1) / 2, k = h === 3 ? 'a' : o.p; G['m' + h][k].push({ ...o, d: hard(o) }) }
const MAX = { m1: 190, m2: 90, m3: 110 }; let n = 0; const out = {};
for (const h in G) { out[h] = {}; for (const k in G[h]) { let A = G[h][k].sort((a, b) => a.d - b.d); /* gelijkmatig uitdunnen, zodat makkelijk en moeilijk blijven */ if (A.length > MAX[h]) { const s = A.length / MAX[h]; A = [...Array(MAX[h])].map((_, i) => A[i * s | 0]) } n += A.length; out[h][k] = A.map(o => o.f + ' ' + o.s.join(' ')); console.log(h, k, A.length, 'moeilijkheid', A[0] && A[0].d.toFixed(1), '..', A.length && A[A.length - 1].d.toFixed(1)) } }
fs.writeFileSync(D + '../../public/rush-data.js', '/* stellingen voor K.O. RUSH, gemaakt met tools/rush (eigen engine); per soort van makkelijk naar moeilijk: bord, zet, antwoord, zet */\nwindow.RUSH_DATA=' + JSON.stringify({ v: 1, ...out }) + ';\n');
console.log('samen', n, 'stellingen,', fs.statSync(D + '../../public/rush-data.js').size, 'bytes');
