/* CHECK ATTACK. Onderdeel van index.html. */

/* ================= ONLINE =================
   Tegen een echt mens, op hetzelfde bord als een gewone partij. De server (api/online.js, lib/online.js) is de baas over zetten, tijd en uitslag;
   hier staat alleen: de stand ophalen, hem laten zien, en jouw zet sturen tot hij zeker aangekomen is.
   Online is altijd chaos: de server kiest de events (lib/chaos.js) en stuurt ze mee als logboek (v.ev); hier spelen ze op volgorde af, tussen de zetten door.
   De klok wacht zolang een event duurt. Filmpjes, hints en terugnemen staan uit: daar wacht de ander niet op. Alleen mat krijgt zijn filmpje.
   Laadt pas als iemand ONLINE kiest. X komt uit index.html (ONX). */
window.ONL_INIT = X => {
'use strict';
const { $, ST, save, SFX, tone, xKing, KEY } = X, P = $('#onl'), B = $('#onlB'), SV = 'gvp-on', T = () => performance.now(), OEV = X.OEV;
const esc = s => String(s).replace(/[^A-Z0-9 ]/gi, ''), sl = ms => new Promise(r => setTimeout(r, ms)), hex = () => [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', LINK = 'https://checkattack.com/?o=', NAT = X.NAT;
const TAB = (() => { try { let t = sessionStorage.getItem(SV + '-tab'); if (!t) sessionStorage.setItem(SV + '-tab', t = hex()); return t } catch (e) { return hex() } })();
let O = null;            // de lopende partij of zoektocht: { id, who, kind, … }
let scr = '', tm = 5, ini = [...(ST.ini || 'AAA')].slice(0, 3), lp = 0, loopN = 0;
const name = () => (ST.ini || 'AAA').slice(0, 3);
const rec = () => ST.onl || (ST.onl = { w: 0, l: 0, d: 0 });
/* bewaren zodat je na verversen of een weggevallen tabblad terug kunt */
const keep = () => { if (O && O.id) try { localStorage.setItem(SV, JSON.stringify({ id: O.id, who: O.who, kind: O.kind, tab: TAB, at: Date.now() })) } catch (e) {} };
const drop = () => { try { const s = JSON.parse(localStorage.getItem(SV) || 'null'); if (!s || s.tab === TAB || !O || s.id === O.id) localStorage.removeItem(SV) } catch (e) {} };

/* ---------- lijn ---------- */
async function net(b, ms = 6000) { try { const r = await fetch(X.API + '/api/online', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b), signal: AbortSignal.timeout(ms) }); if (!r.ok) throw 0; const v = await r.json(); v.at = T(); return v } catch (e) { return null } }
const beacon = b => { try { navigator.sendBeacon(X.API + '/api/online', JSON.stringify(b)) } catch (e) {} };
/* een lus die de stand ophaalt. Nooit twee tegelijk: wie opnieuw begint, zet de oude stil */
function run() { const n = ++loopN; clearTimeout(lp); (async function f() {
  const o = O; if (n !== loopN || !o) return; const t0 = T();
  const v = await net(o.id && !o.queue ? { a: 'get', id: o.id, who: o.who } : { a: 'join', who: o.who, name: name() });
  if (n !== loopN || O !== o) return;
  if (v) { o.fail = 0; if (!o.ok0) o.ok0 = 1; try { apply(v, t0) } catch (e) { console.error('online', e) } } else { o.fail = (o.fail || 0) + 1; line() }
  if (n !== loopN || O !== o) return; const w = v ? pace() : Math.min(3000, 700 + o.fail * 400); if (w) lp = setTimeout(f, w) })() }
/* vaak kijken als de ander moet zetten, rustig als jij aan zet bent, en steeds rustiger als het lang duurt: elk kijkje kost serverruimte. 0 = klaar met kijken.
   Niet trager dan eens per 4 seconden zolang het nog telt: de server koppelt alleen wie net nog iets liet horen (8 s) en begint pas als beiden er zijn (5 s) */
function pace() { const o = O; if (!o.live) { const w = T() - o.t; return o.met ? 900 : w < 30000 ? 1200 : o.queue ? 2000 : 2500 } if (o.res) { const w = T() - o.res; return o.v && o.v.bye || w > 300000 ? 0 : w < 60000 ? 1600 : 4000 } if (X.g.turn() === X.pc) return 3000; const w = T() - o.turn; return w < 10000 ? 750 : w < 40000 ? 1000 : 1500 }
const poke = () => { if (O) run() };
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (O && O.ev) O.late = 1 } else if (O) { ttl(); poke() } });
addEventListener('online', poke);
addEventListener('pagehide', () => { if (O && O.queue && O.id) beacon({ a: 'act', id: O.id, who: O.who, x: 'leave' }) });
let t0 = ''; function ttl(s) { if (s && document.hidden) { if (!t0) t0 = document.title; document.title = s } else if (t0) { document.title = t0; t0 = '' } }
const ding = () => { if (ST.sound) [0, .12, .24].forEach((d, i) => tone([660, 880, 1320][i], .16, 'square', .07, null, d)) };

/* ---------- de stand verwerken ---------- */
function apply(v, sent) { const o = O; if (v.gone) { if (o.queue) { o.id = null; return } return gone() } if (o.id && v.id !== o.id && !o.queue) return;
  if (!o.id || o.queue && v.id !== o.id) { o.id = v.id } o.v = v; if (v.code) o.code = v.code; o.tm = v.tm; if (!v.res) keep();
  if (v.st === 'wait') return;
  o.queue = false; if (!o.met) { o.met = true; o.op = esc(v.op) || '???'; ding(); ttl('FIGHT!') }
  if (v.res === 'none') return off(v);
  if (!v.go) { if (!o.live && scr !== 'meet') show('meet'); return }
  if (!o.live && !o.vs) return begin(v);
  if (o.live) sync(v, sent) }
/* aankondiging en dan het bord. Bij terugkomen meteen het bord */
async function begin(v) { const o = O; o.vs = true; o.me = v.me; const wait = v.in - 500; if (wait > 800 && !v.mv.length) { show('vs'); SFX.vs && SFX.vs(); await sl(wait) } if (O !== o) return;
  const s0 = { col: ST.col, tm: ST.tm, mode: ST.mode, lv: ST.lv }; X.ON = API; API.op = o.op; OEV.stop(); X.prep(); hide(); Object.assign(ST, { col: v.me, tm: v.tm, mode: 'normal', lv: 1 });
  try { X.newGame(!!v.mv.length) } finally { Object.assign(ST, s0); save() }
  o.live = true; o.L = []; o.en = 0; o.pend = 0; o.ed = 0; o.Q = Promise.resolve(); X.busy = v.me !== 'w'; o.t0 = o.v.at + o.v.in; o.turn = T();
  if (v.mv.length) { rebuild(v); X.dlg('WELCOME BACK', X.g.turn() === X.pc ? 'YOUR MOVE.' : o.op + ' IS THINKING.') } sync(o.v, T()); run() }
/* het bord opnieuw opzetten uit de zetten van de server: na terugkomen, of als mijn bord niet klopte */
function rebuild(v, n, cu) { const o = O, E = v.ev || [], z = n == null; if (z) { n = E.length; cu = v.cu } if (z) { o.ck = v.ck; o.t0 = v.at + v.in } o.cu = cu; o.L = v.mv.slice(); o.en = o.ed = n; o.send = null; o.turn = T();
  X.fromMoves(v.mv.map(u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })), E.slice(0, n)); const zet = OEV.zet(cu, E.slice(0, n)).catch(e => console.error('online event', e)); o.pend++; o.Q = Promise.all([o.Q, zet]).then(() => { o.pend--; beurt() }); beurt() }
/* wie is er aan de beurt? Zolang er nog een event speelt niemand */
const beurt = () => { if (O && O.live) X.busy = X.g.turn() !== X.pc || O.pend > 0 };
function sync(v, sent) { const o = O; if (o.res) return after(v);
  const n = o.L.length; for (let i = 0; i < Math.min(n, v.mv.length); i++) if (v.mv[i] !== o.L[i]) { rebuild(v); break }
  if (o.send && v.mv.length > o.send.ply) o.send = null;
  /* mist er een zet van mij die nog onderweg is, dan is dit een oud antwoord: alleen vooruit kijken */
  const E = v.ev || []; for (let i = o.L.length; i <= v.mv.length; i++) { while (o.en < E.length && E[o.en].p <= i) event(E[o.en], o.en++); if (i < v.mv.length) { o.L.push(v.mv[i]); his(v.mv[i], i) } }
  if (v.mv.length === o.L.length && E.length === o.en) o.cu = v.cu;
  if (v.mv.length === o.L.length && !(o.send && sent < o.send.at)) { o.ck = v.ck; o.t0 = v.at + v.in }
  o.away = v.aw > 9000 && !v.res ? T() - v.aw : 0;
  const dr = v.dr || ''; if (dr === 'op' && o.dr !== 'op') { ding(); X.dlg(o.op + ' OFFERS A DRAW', 'TAP DRAW TO SHAKE HANDS. OR PLAY ON.') } if (o.dr === 'me' && !dr && !v.res) X.dlg('NO DRAW', o.op + ' PLAYS ON.'); o.dr = dr; o.dn = v.dn;
  line(); if (v.res && !o.res) { o.res = T(); o.send = null; o.Q = o.Q.then(() => finish(v)).catch(e => { console.error(e); API.fin(v.res) }) } }
/* de zet van de ander. Wacht tot mijn eigen stuk geland is */
function his(u, i) { const o = O; o.Q = o.Q.then(async () => { if (O !== o || X.over) return; const w = o.mvT ? X.MOVE_MS + 60 - (T() - o.mvT) : 0; if (w > 0 && !document.hidden) await sl(w); if (O !== o || X.over || X.g.history().length > i) return; if (X.g.history().length < i) { rebuild(o.v); return }
  const m = X.play({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }, 'bot'); if (!m) { rebuild(o.v); return } o.mvT = o.turn = T(); mat(); X.comment(m, 'bot'); X.lastUci = u; setTimeout(() => X.closeSlot(m.slot), 60);
  beurt(); X.hud(); if (document.hidden) { ttl('YOUR MOVE!'); ding() } X.end() }).catch(e => { console.error('online zet', e); if (O === o) rebuild(o.v) }) }
/* een regel uit het logboek. Kijkt er niemand, of blijft een scene hangen, dan staat alles er meteen goed */
function event(e, n) { const o = O; o.pend++; o.Q = o.Q.then(async () => { if (O !== o || X.over || n < o.ed) return; o.ed = n + 1; if (!OEV.big(e.k)) return OEV.doe(e);
  if (document.hidden) { o.ed = n; rebuild(o.v); return } o.ev = e; const r = await Promise.race([OEV.doe(e).then(() => 1), sl(20000).then(() => 0)]); o.ev = null; if (O !== o || X.over) return; if (!r || o.late) { o.late = 0; rebuild(o.v) } o.turn = T() }).catch(x => { console.error('online event', x); if (O === o) { o.ev = null; rebuild(o.v) } }).finally(() => { o.pend = Math.max(0, o.pend - 1); if (O === o) beurt() }) }
/* wie staat er voor: alleen de stukken op het bord, geen hulp van de computer */
const mat = () => { X.evW = X.mat('w') - X.mat('b') };
async function finish(v) { const o = O; if (o.fin) return; const w = o.mvT ? X.MOVE_MS + 80 - (T() - o.mvT) : 0; if (w > 0) await sl(w); if (O !== o || o.fin) return;
  o.fin = true; drop(); if (o.v.ck) o.ck = o.v.ck; tick(); if (X.over) return;                      /* mat of pat zag het bord zelf al */
  if (v.why === 'mate' || v.why === 'stale') { if (!X.end()) { rebuild(v); X.end() } if (X.over) return }
  X.end({ r: v.res, why: v.why, who: v.res === 'win' ? (X.pc === 'w' ? 'b' : 'w') : X.pc }) }

/* ---------- mijn zet ---------- */
function mine(m) { const o = O; if (!o || !o.live || o.res || X.busy || X.over || X.g.turn() !== X.pc) return; X.busy = true; const ply = X.g.history().length, mv = X.play(m, 'me'); if (!mv) { X.busy = false; return }
  const u = mv.from + mv.to + (mv.promotion || ''), th = Math.max(0, Math.round(T() - o.turn)); if (o.cu && o.cu.k === 'bomb') o.cu = { ...o.cu, t: fuse() * 1000 }; o.mvT = o.turn = T(); o.L.push(u); mat(); X.comment(mv, 'me'); setTimeout(() => X.closeSlot(mv.slot), 700); X.hud();
  if (ply > 1 && o.ck) { const i = X.pc === 'w' ? 0 : 1, ck = o.ck.slice(); ck[i] = Math.max(0, ck[i] - Math.max(0, T() - o.t0)) + o.v.inc; o.ck = ck } o.t0 = T(); if (o.dr === 'op') o.dr = '';
  o.send = { ply, u, th, en: o.en, cu: o.cu, at: T() }; post(o, o.send); praise(mv); X.end() }
/* blijven sturen tot de server hem heeft. Dezelfde zet twee keer is niet erg */
async function post(o, s) { while (O === o && o.send === s) { const at = T(), v = await net({ a: 'move', id: o.id, who: o.who, ply: s.ply, uci: s.u, th: s.th, en: s.en }, 5000); if (O !== o || o.send !== s) return;
  if (v && !v.gone) { o.fail = 0; o.v = v; o.send = null; if (v.err === 'ev') rebuild(v, s.en, s.cu); else if (v.err && v.err !== 'over') { console.error('online', v.err); rebuild(v) } sync(v, at); run(); return } if (v && v.gone) return gone(); o.fail = (o.fail || 0) + 1; line(); await sl(Math.min(2500, 500 * o.fail)) } }
/* alleen een compliment. Wat beter was hoor je niet: je speelt tegen een mens */
function praise(mv) { const o = O, n = X.g.history().length; X.judge(mv.fen0, mv, 'me').then(r => { if (!r || O !== o || X.over && !/brilliant|great/.test(r.cls)) return; r.at = n + 1; X.myMoves.push(r); if (r.cls === 'brilliant') X.brills++; if (X.over || X.g.history().length > n + 1) return;
  if (r.cls === 'brilliant') X.showCallout('BRILLIANT!!', 'grn', 'Brilliant!'); else if (r.cls === 'great') X.showCallout('GREAT MOVE!', 'grn', 'Great move!') }).catch(() => {}) }

/* ---------- klok, knoppen, regel onder de namen ---------- */
let bp = -1;
/* de lont van de bom brandt op bedenktijd. Is hij op, dan kun je niet meer zetten: de server laat hem afgaan */
function fuse() { const o = O; if (!o || !o.cu || o.cu.k !== 'bomb') return 0; const q = Math.max(0, (o.cu.t - Math.max(0, T() - o.t0)) / 1000); if (!q && X.g.turn() === X.pc) { X.busy = true; if (T() - (o.pk || 0) > 700) { o.pk = T(); poke() } } return q }
function tick() { const o = O; if (!o || !o.live || !o.ck) return; const n = X.g.history().length, s = X.g.turn(), c = X.clk, el = n > 1 && !o.res ? Math.max(0, T() - o.t0) : 0; c.w = Math.max(0, o.ck[0] - (s === 'w' ? el : 0)); c.b = Math.max(0, o.ck[1] - (s === 'b' ? el : 0));
  if (!o.res && s === X.pc && n > 1 && c[s] < 10000) { const q = Math.ceil(c[s] / 1000); if (q !== bp) { bp = q; if (ST.sound) tone(880, .06, 'square', .05) } } X.clkDraw(); if (!o.res && c[s] <= 0 && T() - (o.pk || 0) > 1200) { o.pk = T(); poke() } }
/* wat er nu aan de hand is, in de regel boven de tekst */
function line() { const o = O; if (!o || !o.live || o.res) return; const e = $('#tag'), op = o.op; let s = '';
  if (o.fail > 1) s = 'NO CONNECTION. TRYING AGAIN...';
  else if (o.away) s = `${op} IS GONE. ${Math.max(0, Math.ceil(60 - (T() - o.away) / 1000))}`;
  else if (X.g.history().length < 2) { const q = Math.ceil(40 - (T() - o.t0) / 1000); if (q < 26) s = X.g.turn() === X.pc ? `MAKE YOUR MOVE. ${Math.max(0, q)}` : `${op} HAS TO MOVE. ${Math.max(0, q)}` }
  else if (X.g.turn() !== X.pc && T() - (o.mvT || 0) > 1900) s = op + ' IS THINKING...';
  if (s) { if (e.textContent !== s) { e.textContent = s; o.ln = s } } else if (o.ln && e.textContent === o.ln) { e.textContent = X.g.turn() === X.pc ? 'YOUR MOVE' : op; o.ln = '' } }
let sure = 0; function btns() { const o = O, n = $('#bNew'), d = $('#bUndo'), on = o && o.live && !o.res, s = (b, t, off) => { if (b.textContent !== t) b.textContent = t; off = String(!!off); if (b.getAttribute('aria-disabled') !== off) b.setAttribute('aria-disabled', off) };
  s(n, sure > T() ? 'SURE?' : 'RESIGN', !on); s(d, !o ? 'DRAW' : o.dr === 'me' ? 'ASKED' : 'DRAW', !on || X.g.history().length < 2 || o.dr === 'me' || o.dn); d.classList.toggle('dr5', !!on && o.dr === 'op'); line() }
async function act(x) { const o = O, at = T(), v = await net({ a: 'act', id: o.id, who: o.who, x }); if (O !== o) return null; if (v && !v.gone) { o.v = v; apply(v, at) } return v }
function quit() { const o = O; if (!o || !o.live || o.res) return; if (sure < T()) { sure = T() + 2500; btns(); return } sure = 0; give() }
/* opgeven moet ook lukken als de lijn even weg is */
async function give() { const o = O; o.quit = true; X.busy = true; for (let i = 0; O === o && !o.res && i < 30; i++) { if (await act('resign')) break; await sl(1000) } }
async function draw() { const o = O; if (!o || !o.live || o.res || o.dr === 'me' || o.dn || X.g.history().length < 2) return; const yes = o.dr === 'op'; const v = await act('draw'); if (v && !v.res && !yes) X.dlg('DRAW OFFERED', `NOW IT IS UP TO ${o.op}.`) }

/* ---------- afloop ---------- */
const WHY = (r, w, op) => ({ mate: r === 'win' ? 'YOU WIN BY CHECKMATE' : op + ' WINS BY CHECKMATE', time: r === 'win' ? op + ' RAN OUT OF TIME' : r === 'lose' ? 'YOU RAN OUT OF TIME' : 'TIME UP. NO MATE LEFT.', resign: r === 'win' ? op + ' THREW IN THE TOWEL' : 'YOU THREW IN THE TOWEL', left: r === 'win' ? op + ' LEFT THE RING' : 'YOU WERE GONE TOO LONG', agree: 'YOU SHOOK HANDS', stale: 'NO MOVE LEFT. THAT IS A DRAW.', rep: 'SAME POSITION THREE TIMES', fifty: '50 MOVES WITHOUT A CAPTURE', mat: 'TOO FEW PIECES LEFT TO WIN' }[w] || '');
function seq(fz, fin) { const r = fz.r, w = fz.why, op = O ? O.op : ''; if (w === 'resign' && X.CNR && r === 'lose') X.CNR.towel(() => {}); else if (X.CNR) X.CNR.over(r); SFX.ko && r !== 'draw' && SFX.ko(); X.showCallout(r === 'draw' ? 'DRAW' : w === 'time' ? 'TIME UP!' : w === 'resign' ? 'THE TOWEL!' : w === 'left' ? 'NO SHOW!' : 'K.O.!', '', r === 'draw' ? 'Draw!' : w === 'time' ? 'Time up!' : w === 'resign' ? 'The towel is in!' : r === 'win' ? 'You win!' : 'Game over!'); X.dlg(r === 'win' ? 'YOU WIN' : r === 'lose' ? op + ' WINS' : 'DRAW', WHY(r, w, op), r === 'lose'); setTimeout(fin, 2100) }
function fin(r) { const o = O; if (!o || o.out) return; o.out = true; if (!o.res) o.res = T(); const R = rec(); R[r === 'win' ? 'w' : r === 'lose' ? 'l' : 'd']++; if (r === 'win') ST.w = X.winsN() + 1; ST.games++; save(); o.r = r; o.n = Math.ceil(X.g.history().length / 2); o.ac = X.acc(); X.say(r === 'win' ? 'You win!' : r === 'lose' ? 'Game over!' : 'Draw!'); show('res'); poke() }
/* na afloop: wil de ander een revanche, of is hij weg? */
function after(v) { const o = O; if (v.nx && v.nx !== o.id) { const n = { id: v.nx, who: o.who, kind: o.kind, op: o.op, met: true }; O = n; keep(); ding(); show('meet'); run(); return } v.bye = v.bye || v.aw > 15000 ? 1 : 0; const k = (v.rm || []).join() + v.bye; if (k !== o.rk) { o.rk = k; if (v.rm && v.rm[1] && !v.rm[0]) ding(); if (scr === 'res') resBtn() } }
/* het ging niet door: niemand verliest iets */
function off(v) { const o = O, op = o.op, was = o.kind; drop(); stopG(); O = null; loopN++; if (o.quit) return show('home'); const mineF = v.why === 'nomove' && o.live && X.g.turn() === X.pc; if (was === 'q' && !mineF && v.why !== 'cancel') return find(`${op} DID NOT SHOW UP.`); show('off', { t: 'FIGHT IS OFF', s: mineF ? 'YOU DID NOT MAKE A MOVE.' : v.why === 'cancel' ? `${op} LEFT.` : `${op} DID NOT SHOW UP.` }) }
function gone() { drop(); stopG(); O = null; loopN++; show('off', { t: 'FIGHT IS GONE', s: 'THIS ONE IS OVER.' }) }
function stopG() { ttl(); if (X.ON) { X.ON = null; X.stopGame() } }
/* weg uit de partij of uit de rij */
async function leave() { const o = O; if (!o) { stopG(); hide(); return } const live = o.live && !o.res; drop(); loopN++; clearTimeout(lp); stopG(); O = null; for (let i = 0; i < 5; i++) { if (!o.id || await net({ a: 'act', id: o.id, who: o.who, x: live ? 'resign' : 'leave' })) break; await sl(1200) } if (live) { rec().l++; save() } }

/* ---------- zoeken, link maken, aannemen ---------- */
function find(msg) { O = { who: hex(), kind: 'q', queue: true, t: T() }; show('find', { s: msg }); run() }
async function make() { const o = O = { who: hex(), kind: 'link', t: T() }; show('link'); const v = await net({ a: 'make', who: o.who, name: name(), tm }); if (O !== o) return; if (!v || !v.code) { O = null; show('off', { t: 'NO CONNECTION', s: 'ONLINE IS CLOSED RIGHT NOW. TRY AGAIN LATER.' }); return } apply(v, T()); show('link'); run() }
async function take(code) { const o = O = { who: hex(), kind: 'link', t: T() }; const v = await net({ a: 'take', who: o.who, name: name(), code }); if (O !== o) return; if (!v) { O = null; show('inv', { code, err: 'NO CONNECTION. TRY AGAIN.' }); return } if (v.gone || v.full) { O = null; show('off', { t: v.full ? 'TOO LATE' : 'FIGHT IS GONE', s: v.full ? 'SOMEONE ELSE TOOK THIS FIGHT.' : 'ASK FOR A NEW LINK.' }); return } o.id = v.id; apply(v, T()); run() }
async function invite(code) { show('wait'); const v = await net({ a: 'peek', code }); if (!v) return show('inv', { code, n: '', err: 'NO CONNECTION. TRY AGAIN.' }); if (v.gone || !v.open) return show('off', { t: 'FIGHT IS GONE', s: 'ASK FOR A NEW LINK.' }); show('inv', { code, n: esc(v.n), tm: v.tm }) }
const url = () => LINK + (O && O.code || '');
async function share(b) { const text = `CHECK ATTACK: ${name()} CHALLENGES YOU. ${O.tm || tm} MINUTES EACH.`; if (navigator.share && matchMedia('(pointer:coarse)').matches) try { await navigator.share({ title: 'CHECK ATTACK', text, url: url() }); b.textContent = 'SENT!'; return } catch (e) { if (e && e.name === 'AbortError') return } try { await navigator.clipboard.writeText(text + '\n' + url()); b.textContent = 'COPIED!' } catch (e) { b.textContent = 'HOLD THE LINK TO COPY' } }
/* terug na verversen: dezelfde tab meteen, een ander tabblad alleen als het oude stil is */
async function resume() { let s = null; try { s = JSON.parse(localStorage.getItem(SV) || 'null') } catch (e) {} if (!s || !s.id || !s.who || Date.now() - s.at > 36e5 || s.tab !== TAB && Date.now() - s.at < 6000) return false; const v = await net({ a: 'get', id: s.id, who: s.who }, 4000); if (!v) return false; if (v.gone || v.res || v.st === 'done') { localStorage.removeItem(SV); return false } if (v.st === 'wait' && s.kind === 'q') { localStorage.removeItem(SV); net({ a: 'act', id: s.id, who: s.who, x: 'leave' }); return false } O = { id: s.id, who: s.who, kind: s.kind, t: T() }; if (v.st === 'wait') { apply(v, T()); show('link') } else apply(v, T()); run(); return true }

/* ---------- schermen ---------- */
const btn = (k, t, c = 'go5') => `<button class="${c}" data-k="${k}">${t}</button>`, clock = m => `${m} MINUTES EACH. +2 SECONDS PER MOVE.`;
const ring = `<div class="rg5"><canvas id="onC"></canvas></div>`;
const pick = () => `<div class="nm5"><span>YOU ARE</span><div class="in5">${ini.map((c, i) => `<div><button data-i="${i}" data-d="1" aria-label="Next letter">▲</button><em>${c}</em><button data-i="${i}" data-d="-1" aria-label="Previous letter">▼</button></div>`).join('')}</div></div>`;
let D = {}; function show(s, d = {}) { scr = s; D = d; const o = O, op = o && o.op || ''; let h = '', t = 'ONLINE';
  if (s === 'home') { const R = ST.onl; h = `<div class="col">${ring}</div><div class="col">${pick()}${btn('find', 'FIND OPPONENT')}${btn('friend', 'CHALLENGE A FRIEND', 'go5 b5')}<p class="sm5">${R && R.w + R.l + R.d ? `${R.w} WON. ${R.l} LOST. ${R.d} DRAW.` : '5 MINUTES EACH. EVENTS PAY IN SECONDS.'}</p></div>` }
  else if (s === 'friend') { t = 'CHALLENGE'; h = `<div class="col">${ring}</div><div class="col"><p class="hd5">HOW LONG?</p><div class="ch5">${[3, 5, 10].map(m => `<button data-m="${m}" aria-pressed="${m === tm}">${m} MIN</button>`).join('')}</div>${btn('make', 'MAKE THE LINK')}<p class="sm5">SEND IT TO A FRIEND. WHOEVER OPENS IT FIGHTS YOU.</p></div>` }
  else if (s === 'link') { t = 'CHALLENGE'; h = `<div class="col">${ring}</div><div class="col">${o && o.code ? `<p class="hd5">SEND THIS LINK</p><p class="ln5">${url().replace('https://', '')}</p>${btn('share', navigator.share && matchMedia('(pointer:coarse)').matches ? 'SEND' : 'COPY THE LINK')}<p class="sm5 bl5">WAITING FOR YOUR FRIEND...</p><p class="sm5">KEEP THIS SCREEN OPEN. THE LINK WORKS FOR ONE HOUR.</p>` : '<p class="sm5 bl5">ONE MOMENT...</p>'}</div>` }
  else if (s === 'find') h = `<div class="col">${ring}</div><div class="col">${d.s ? `<p class="sm5">${d.s}</p>` : ''}<p class="hd5 bl5">LOOKING FOR<br>AN OPPONENT</p><p class="tm5" id="onT">0:00</p><div id="onM"></div>${btn('stop', 'STOP', 'go5 b5')}</div>`;
  else if (s === 'inv') { t = 'CHALLENGE'; h = `<div class="col">${ring}</div><div class="col"><p class="hd5">${d.n || 'SOMEONE'}<br>CHALLENGES YOU!</p>${pick()}${d.err ? `<p class="sm5 er5">${d.err}</p>` : ''}${btn('take', 'FIGHT!')}${btn('home', 'NOT NOW', 'go5 b5')}<p class="sm5">${clock(d.tm || 5)}</p></div>` }
  else if (s === 'meet') h = `<div class="col">${ring}</div><div class="col"><p class="hd5">${op}</p><p class="sm5 bl5">${o && o.kind === 'link' ? `WAITING FOR ${op} TO COME BACK...` : 'GET READY...'}</p>${btn('stop', 'STOP', 'go5 b5')}</div>`;
  else if (s === 'vs') h = `<div class="col vs5"><p class="hd5"><span class="${o.me === 'w' ? 'au' : 'pu'}">${name()}</span> VS <span class="${o.me === 'w' ? 'pu' : 'au'}">${op}</span></p>${ring}<p class="sm5">YOU PLAY ${o.me === 'w' ? 'GOLD. YOU OPEN.' : 'PURPLE. ' + op + ' OPENS.'}<br>EVENTS PAY IN SECONDS. THE CLOCK WAITS.</p></div>`;
  else if (s === 'res') { t = 'RESULT'; h = `<div class="col">${ring}</div><div class="col"><p class="hd5 bg5 ${o.r}">${o.r === 'win' ? (X.g.in_checkmate() ? 'K.O.!' : 'YOU WIN!') : o.r === 'lose' ? 'GAME OVER' : 'DRAW'}</p><p class="sm5">${WHY(o.r, o.v && o.v.why || (X.g.in_checkmate() ? 'mate' : 'stale'), op)}</p><p class="st5"><span>MOVES<b>${o.n}</b></span>${o.ac == null ? '' : `<span>ACCURACY<b>${o.ac}%</b></span>`}<span>ONLINE WINS<b>${rec().w}</b></span></p><p class="sm5" id="onR"></p>${btn('rematch', 'REMATCH')}${btn('find', 'NEW OPPONENT', 'go5 b5')}</div>` }
  else if (s === 'off') h = `<div class="col">${ring}</div><div class="col"><p class="hd5">${d.t}</p><p class="sm5">${d.s}</p>${btn('find', 'FIND OPPONENT')}${btn('friend', 'CHALLENGE A FRIEND', 'go5 b5')}</div>`;
  else h = '<p class="sm5 bl5">ONE MOMENT...</p>';
  $('#onlH').textContent = t; B.dataset.s = s; B.innerHTML = h; P.classList.add('on'); $('#onlX').style.visibility = s === 'vs' ? 'hidden' : ''; if (s === 'res') resBtn(); if (!dr) { dr = 1; requestAnimationFrame(paint) } }
const hide = () => { scr = ''; P.classList.remove('on'); B.innerHTML = '' };
function resBtn() { const v = O && O.v || {}, b = B.querySelector('[data-k=rematch]'), p = $('#onR'); if (!b) return; const rm = v.rm || [0, 0], op = O.op; b.disabled = !!(v.bye || rm[0]); b.textContent = rm[1] && !rm[0] ? 'ACCEPT REMATCH' : rm[0] ? 'WAITING...' : 'REMATCH'; b.classList.toggle('bl5', !!(rm[1] && !rm[0])); p.textContent = v.bye ? op + ' LEFT.' : rm[1] && !rm[0] ? op + ' WANTS A REMATCH!' : rm[0] ? 'ASKED ' + op + ' FOR A REMATCH.' : '' }
/* in de rij: tijd erbij, en na een tijdje eerlijk zeggen dat het stil is */
setInterval(() => { if (scr !== 'find' || !O) return; const s = Math.floor((T() - O.t) / 1000), e = $('#onT'), m = $('#onM'); if (e) e.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); const k = O.fail > 1 ? 'x' : s > 20 ? 'q' : ''; if (m && m.dataset.k !== k) { m.dataset.k = k; m.innerHTML = k === 'x' ? '<p class="sm5 er5">NO CONNECTION. TRYING AGAIN...</p>' : k ? `<p class="sm5">IT IS QUIET RIGHT NOW. YOU KEEP YOUR SPOT.</p>${btn('friend', 'CHALLENGE A FRIEND', 'go5')}${btn('bot', 'FIGHT KING K.O.', 'go5 b5')}` : '' } }, 250);
/* de twee koningen */
let dr = 0; function paint() { const c = $('#onC'); if (!c || !P.classList.contains('on')) { dr = 0; return } requestAnimationFrame(paint); if (document.hidden) return; const w = c.clientWidth, h = c.clientHeight, z = Math.min(2, devicePixelRatio || 1); if (!w || !h) return; if (c.width !== Math.round(w * z) || c.height !== Math.round(h * z)) { c.width = Math.round(w * z); c.height = Math.round(h * z) } const x = c.getContext('2d'); if (!x) return; x.setTransform(z, 0, 0, z, 0, 0); x.imageSmoothingEnabled = false;
  const o = O, me = o && o.me || 'w', op = me === 'w' ? 'b' : 'w', t = T() / 1000, still = X.CALM(), two = scr !== 'find' && scr !== 'link' || o && o.met, k = Math.min(w / 105, h / 50), y = h * .9, g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1a0640'); g.addColorStop(.62, '#7b2cff'); g.addColorStop(.63, '#2a1160'); g.addColorStop(1, '#12052a'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < 3; i++) x.fillRect(0, h * (.66 + i * .1), w, 2); const b = (q) => still ? 0 : Math.abs(Math.sin(t * 3.2 + q)) * k * 1.6, r = scr === 'res' ? o && o.r : '', f = (q) => r === 'win' ? (q ? 1 : 7) : r === 'lose' ? (q ? 7 : 1) : 0;
  xKing(x, me, f(0), w * .29, y - b(0), k, {}); if (two) xKing(x, op, f(1), w * .71, y - b(1.3), k, { flip: 1 }); else { x.globalAlpha = .55 + (still ? 0 : .35 * Math.sin(t * 4)); xKing(x, op, 0, w * .71, y, k, { flip: 1, tint: '#0c0320' }); x.globalAlpha = 1; x.fillStyle = '#ffe066'; x.font = `${Math.round(k * 13)}px "Press Start 2P",monospace`; x.textAlign = 'center'; x.fillText('?', w * .71, y - k * 15) } }

const toMenu = () => { hide(); X.showMenu() };
function back() { if (scr === 'vs') return; SFX.back && SFX.back(); if (scr === 'friend' || scr === 'off') { show('home'); return } if (scr === 'home' || scr === 'inv' || scr === 'wait') { toMenu(); return } leave(); if (scr === 'res' || scr === 'meet') toMenu(); else show('home') }
$('#onlX').onclick = back;
B.onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; if (b.dataset.i != null) { const i = +b.dataset.i; ini[i] = ABC[(ABC.indexOf(ini[i]) + +b.dataset.d + 36) % 36]; ST.ini = ini.join(''); ST.named = true; save(); b.parentElement.querySelector('em').textContent = ini[i]; SFX.arw && SFX.arw(+b.dataset.d); return } if (b.dataset.m) { tm = +b.dataset.m; SFX.click(); for (const q of B.querySelectorAll('[data-m]')) q.setAttribute('aria-pressed', +q.dataset.m === tm); return }
  const k = b.dataset.k; SFX.click(); X.A(); if (k === 'find') { const o = O; if (o) leave(); stopG(); find() } else if (k === 'friend') { if (O) leave(); show('friend') } else if (k === 'make') make(); else if (k === 'share') share(b); else if (k === 'stop') { const m = O && O.met; leave(); m ? toMenu() : show('home') } else if (k === 'home') show('home'); else if (k === 'take') take(D.code); else if (k === 'bot') { leave(); hide(); X.bot() } else if (k === 'rematch') { b.disabled = true; b.textContent = 'WAITING...'; act('rematch').then(v => { if (!v && scr === 'res') { b.disabled = false; b.textContent = 'REMATCH' } }) } };
const API = { op: '', fuse, t0: () => O.t0, mine, quit, draw, tick, btns, seq, fin, leave: () => { leave(); toMenu() } };
return { open(o = {}) { ini = [...(ST.ini || 'AAA').padEnd(3, 'A')].slice(0, 3).map(c => ABC.includes(c) ? c : 'A'); if (o.code) return invite(o.code); show('home') }, resume, back, on: () => P.classList.contains('on'), get O() { return O }, api: API };
};
