// node niveau.cjs MENS N SEED SKILL DIEPTE FEN|- [blunder] [spread]   -> wint een nagebootste speler (goud) van deze instelling?
const KO = require('../../public/ko-engine.js'); const ch = require('../../public/vendor/chess-0.10.3.min.js'), Chess = ch.Chess || ch;
const [, , MENS, N, SEED, SK, DP, FEN, BL, SP] = process.argv; let s = +SEED || 1; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647;
const H = { leek: [.45, { depth: 1, spread: 260 }], beginner: [.22, { depth: 1, spread: 170 }], hobby: [.07, { depth: 2, spread: 110 }], club: [.01, { depth: 4, spread: 45 }] }[MENS];
let w = 0, d = 0, l = 0, mv = 0; const t0 = Date.now(); let i = 0;
for (; i < +N && Date.now() - t0 < 50000; i++) { const g = FEN && FEN !== '-' ? new Chess(FEN) : new Chess(); let n = 0; while (!g.game_over() && n < 200) { KO.load(g.fen()); let r; if (g.turn() === 'w') { const ms = g.moves({ verbose: true }); if (rnd() < H[0]) { g.move(ms[Math.floor(rnd() * ms.length)]); n++; continue } r = KO.go({ ms: 25, rnd, ...H[1] }) } else { const st = KO.koStyle(+SK, (n >> 1) + 1); if (BL) st.blunder = +BL; if (SP) st.spread = +SP; r = KO.go({ ms: 40, depth: +DP, rnd, ...st }) } if (!g.move({ from: r.uci.slice(0, 2), to: r.uci.slice(2, 4), promotion: r.uci[4] || 'q' })) break; n++ }
  if (g.in_checkmate()) g.turn() === 'b' ? w++ : l++; else d++; mv += n / 2 }
console.log(`${MENS.padEnd(9)} skill ${SK} diepte ${DP} ${FEN && FEN !== '-' ? 'zonder ' + FEN.slice(0, 8) : 'gelijk'} ${BL || ''}/${SP || ''}: wint ${w} remise ${d} verliest ${l} (${i}) zetten ${(mv / i).toFixed(0)}`);
