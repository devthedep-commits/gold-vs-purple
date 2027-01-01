// Neemt een stukje van de game op, beeld voor beeld op een eigen klok: altijd 60 beelden per seconde, hoe druk de laptop ook is.
// Gebruik: import { neem } from './neem.mjs'; await neem(C, { base, w, h, z, sec, zet: async t => {}, doe: [[0.5, 'js'], [1, t => t.tik('e2')]], uit: 'map' })
import fs from 'node:fs'; import { chrome, sl } from '../qa/chrome.mjs';
const KLOK = fs.readFileSync(new URL('./klok.js', import.meta.url), 'utf8'); export const FPS = 60; export { chrome, sl, fs };
export async function neem(C, o) {
  const { base, w = 390, h = 844, z = 2, touch = w < 900, sec, zet, doe = [], uit, pre = '', warm = 1500, geluid = true } = o;
  fs.rmSync(uit, { recursive: true, force: true }); fs.mkdirSync(uit, { recursive: true });
  const t = await C.tab(base + (base.includes('?') ? '&' : '?') + 'seed=' + (o.seed || 7), { w, h, z, touch, wait: 400, pre: KLOK + ';' + pre });
  t.until = async (x, max = 12000) => { const a = Date.now(); while (Date.now() - a < max) { if (await t.X(x).catch(() => 0)) return true; await sl(50) } throw new Error(uit + ': niet gezien: ' + x) };
  await t.until(`typeof newGame==='function'`); await sl(warm); if (zet) await zet(t); await t.ev('__freeze();__rec();0');
  /* een vinger of muis in beeld op de plek van de tik */
  t.wijs = [];
  const N = Math.round(sec * FPS), nm = i => String(i).padStart(5, '0') + '.jpg', L = doe.map(([s, f]) => [Math.round(s * FPS), f]).sort((a, b) => a[0] - b[0]); let k = 0, n = 0;
  for (; n < N; n++) {
    while (k < L.length && L[k][0] <= n) { const f = L[k++][1]; if (typeof f === 'string') await t.X(`{${f}};0`); else await f(t, n) }
    await t.ev(`__step(${1000 / FPS})`);
    const { data } = await t.c('Page.captureScreenshot', { format: 'jpeg', quality: 90, optimizeForSpeed: true }); fs.writeFileSync(`${uit}/${nm(n)}`, Buffer.from(data, 'base64'));
    if (o.stop && n % 6 === 0 && await t.X(o.stop).catch(() => false)) { n++; break }
  }
  if (geluid) fs.writeFileSync(`${uit}.pcm`, Buffer.from(await t.ev(`__wav(${n / FPS},${o.hard || 0})`), 'base64'));
  fs.writeFileSync(`${uit}.json`, JSON.stringify({ n, w: w * z, h: h * z, tik: t.wijs })); const errs = t.errs.slice(); await t.close(); return { n, errs };
}
