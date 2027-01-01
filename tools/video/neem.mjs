// Neemt een stukje van de game op, beeld voor beeld op een eigen klok: altijd 60 beelden per seconde, hoe druk de laptop ook is.
// Gebruik: import { neem } from './neem.mjs'; await neem(C, { base, w, h, z, sec, zet: async t => {}, doe: [[0.5, 'js'], [1, t => t.tik('e2')]], uit: 'map' })
import fs from 'node:fs'; import { chrome, sl } from '../qa/chrome.mjs';
const KLOK = fs.readFileSync(new URL('./klok.js', import.meta.url), 'utf8'); export const FPS = 60; export { chrome, sl, fs };
/* een vinger (of muis) in beeld op de plek van de tik */
const VING = `(()=>{const d=document.createElement('div');d.style.cssText='position:fixed;left:0;top:0;width:50px;height:50px;margin:-25px 0 0 -25px;border-radius:50%;background:rgba(255,255,255,.3);box-shadow:0 0 0 3px #fff,0 0 0 5px rgba(0,0,0,.55),0 0 20px rgba(255,196,46,.9);pointer-events:none;z-index:2147483647;opacity:0';document.documentElement.append(d);window.__tik=(x,y)=>{d.style.transform='translate('+x+'px,'+y+'px)';d.getAnimations().forEach(a=>a.cancel());d.animate([{opacity:1,scale:.55},{opacity:1,scale:1,offset:.3},{opacity:0,scale:1.3}],{duration:480,fill:'both'})}})();0`;
export async function neem(C, o) {
  const { base, w = 390, h = 844, z = 2, touch = w < 900, sec, zet, doe = [], uit, pre = '', warm = 1500, geluid = true } = o;
  fs.rmSync(uit, { recursive: true, force: true }); fs.mkdirSync(uit, { recursive: true });
  /* laden: opnemen vanaf het openen van de pagina, op een trage lijn. De opname loopt langzamer dan echt, dus de lijn gaat evenveel trager (o.traag) */
  if (o.laden) { const t = await C.tab('about:blank', { w, h, z, touch, wait: 100, pre: KLOK }); const f = o.traag || 6; await t.c('Network.emulateNetworkConditions', { offline: false, latency: 150 * f, downloadThroughput: 180000 / f, uploadThroughput: 84000 / f }); t.c('Page.navigate', { url: base + '?seed=7' }).catch(() => 0);
    let n = 0; for (let i = 0; i < 200; i++) { if (await t.ev(`location.href!=='about:blank'&&typeof __freeze==='function'&&(__freeze(),__rec(),1)`).catch(() => 0)) break; await sl(20) }
    for (; n < sec * FPS; n++) { const a = Date.now(); await t.ev(`__step(${1000 / FPS})`).catch(() => 0); const { data } = await t.c('Page.captureScreenshot', { format: 'jpeg', quality: 90, optimizeForSpeed: true }); fs.writeFileSync(`${uit}/${String(n).padStart(5, '0')}.jpg`, Buffer.from(data, 'base64')); const d = Date.now() - a, w = 1000 / FPS * f - d; if (w > 0) await sl(w) }
    fs.writeFileSync(`${uit}.pcm`, Buffer.alloc(Math.round(n / FPS * 44100) * 4)); fs.writeFileSync(`${uit}.json`, JSON.stringify({ n, w: w * z, h: h * z, v0: 0, merk: {} })); const errs = t.errs.slice(); await t.close(); return { n, errs } }
  const t = await C.tab(base + (base.includes('?') ? '&' : '?') + 'seed=' + (o.seed || 7), { w, h, z, touch, wait: 400, reduce: !!o.reduce, pre: KLOK + ';' + pre });
  t.until = async (x, max = 12000) => { const a = Date.now(); while (Date.now() - a < max) { if (await t.X(x).catch(() => 0)) return true; await sl(50) } throw new Error(uit + ': niet gezien: ' + x) };
  t.at = async (x, y) => { if (!o.stil) await t.ev(`window.__tik&&__tik(${x},${y});0`); if (!touch) return t.click(x, y); await t.c('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await t.c('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) };
  t.box = sel => t.ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;const b=e.getBoundingClientRect();return{x:b.x+b.width/2,y:b.y+b.height/2,w:b.width,h:b.height}})()`);
  t.op = async sel => { const r = await t.box(sel); if (!r) { console.log(uit, 'niet gevonden:', sel); return } await t.at(r.x, r.y) }; t.sq = s => t.op(`#board [data-s="${s}"]`);
  await t.until(`typeof newGame==='function'`, 20000); await sl(warm); if (zet) await zet(t); await t.ev(VING); await t.ev('__freeze();__rec();0'); const v0 = await t.ev('performance.now()');
  const N = Math.round(sec * FPS), nm = i => String(i).padStart(5, '0') + '.jpg', L = doe.map(([s, f]) => [Math.round(s * FPS), f]).sort((a, b) => a[0] - b[0]); let k = 0, n = 0;
  for (; n < N; n++) {
    while (k < L.length && L[k][0] <= n) { const f = L[k++][1]; if (typeof f === 'string') await t.X(`{${f}};0`); else await f(t, n) }
    if (o.elke) await o.elke(t, n);
    await t.ev(`__step(${1000 / FPS})`);
    const { data } = await t.c('Page.captureScreenshot', { format: 'jpeg', quality: 90, optimizeForSpeed: true }); fs.writeFileSync(`${uit}/${nm(n)}`, Buffer.from(data, 'base64'));
    if (o.stop && n % 6 === 0 && await t.X(o.stop).catch(() => false)) { n++; break }
  }
  if (geluid) fs.writeFileSync(`${uit}.pcm`, Buffer.from(await t.ev(`__wav(${n / FPS},${o.hard || 0})`), 'base64'));
  fs.writeFileSync(`${uit}.json`, JSON.stringify({ n, w: w * z, h: h * z, v0, merk: t.merk || {} })); const errs = t.errs.slice(); await t.close(); return { n, errs };
}
