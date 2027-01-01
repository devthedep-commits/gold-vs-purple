// Tekstplaten voor de video: doorzichtige png's in de letters van de game. Alles wat in beeld staat behalve de opnames zelf.
import fs from 'node:fs'; import path from 'node:path'; import { chrome, sl } from '../qa/chrome.mjs';
const F = new URL('../../public/fonts/', import.meta.url), b64 = f => fs.readFileSync(new URL(f, F)).toString('base64');
const CSS = `@font-face{font-family:P;src:url(data:font/woff2;base64,${b64('press-start-2p.woff2')})}@font-face{font-family:R;src:url(data:font/woff2;base64,${b64('russo-one.woff2')})}
*{box-sizing:border-box;margin:0}html,body{background:transparent;color:#fff;font-family:R;-webkit-font-smoothing:antialiased;width:1920px;height:1080px;overflow:hidden}
.k{font:400 17px/1 P;color:#c9b6ff;letter-spacing:1px;white-space:nowrap}.k b{color:#ffc42e;font-weight:400}
h1{font:italic 400 84px/.98 R;text-transform:uppercase;background:linear-gradient(#fff 12%,#ffe066 46%,#ff8a1a 88%);-webkit-background-clip:text;color:transparent;filter:drop-shadow(0 4px 0 #14040c) drop-shadow(5px 0 0 #14040c);padding:.06em .16em .06em 0;margin-left:-4px}
h2{font:italic 400 58px/1.02 R;text-transform:uppercase;background:linear-gradient(#fff 12%,#ffe066 46%,#ff8a1a 88%);-webkit-background-clip:text;color:transparent;filter:drop-shadow(0 4px 0 #14040c) drop-shadow(4px 0 0 #14040c);padding:.06em .16em .06em 0}
p{font:400 33px/1.32 R;color:#fff}p+p{margin-top:20px}p s{text-decoration:none;color:#ffc42e}p em{font-style:normal;color:#b48cff}
.lb{display:inline-block;font:400 20px/1 P;padding:13px 16px 11px;border:4px solid #000;box-shadow:0 0 0 3px #fff}.lb.o{background:#4a3a66;color:#e6dcff;box-shadow:0 0 0 3px #a493c8}.lb.n{background:#ffc42e;color:#1a0b06}
.f{border:5px solid #000;box-shadow:0 0 0 3px #7a5cc8,0 0 46px rgba(140,90,255,.35)}.f.n{box-shadow:0 0 0 3px #ffc42e,0 0 46px rgba(255,180,40,.35)}`;
export async function platen(map, L) {
  fs.mkdirSync(map, { recursive: true }); const C = await chrome(), t = await C.tab('about:blank', { w: 1920, h: 1080, z: 1, touch: false, wait: 100 });
  await t.c('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } }); await t.ev(`document.head.innerHTML='<meta charset=utf-8><style>'+${JSON.stringify(CSS)}+'</style>';0`); const uit = {};
  for (const [id, html, o = {}] of L) { await t.ev(`document.body.innerHTML=${JSON.stringify(html)};document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(0)))))`);
    /* tekst die buiten beeld loopt of over een film heen valt, is een fout */
    const q = await t.ev(`[...document.querySelectorAll('[data-past]')].filter(e=>e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1).map(e=>e.textContent.slice(0,40))`); if (q.length) console.log('PAST NIET', id, q);
    const r = o.clip || { x: 0, y: 0, width: 1920, height: 1080 }, { data } = await t.c('Page.captureScreenshot', { format: 'png', clip: { ...r, scale: 1 } }); fs.writeFileSync(path.join(map, id + '.png'), Buffer.from(data, 'base64')); uit[id] = path.join(map, id + '.png') }
  C.stop(); return uit }
/* cijfers van de stopwatch: 0 tot 9 en een punt naast elkaar */
export const cijfers = (kl) => [`<div style="display:flex;width:660px;height:92px">${[...'0123456789.'].map(c => `<span style="width:60px;text-align:center;font:400 54px/92px P;color:${kl};text-shadow:5px 5px 0 #000,-3px -3px 0 #000,3px -3px 0 #000,-3px 3px 0 #000">${c}</span>`).join('')}</div>`, { clip: { x: 0, y: 0, width: 660, height: 92 } }];
/* achtergrond: donkerpaars met een raster dat naar achteren loopt, zoals een kast in een donkere hal */
export const grond = `<div style="position:absolute;inset:0;background:radial-gradient(1200px 700px at 68% 46%,#2a1052 0,#150828 46%,#07030f 100%)"></div><div style="position:absolute;inset:0;opacity:.16;background-image:linear-gradient(#a98cff 1px,transparent 1px),linear-gradient(90deg,#a98cff 1px,transparent 1px);background-size:48px 48px;-webkit-mask:linear-gradient(transparent 30%,#000)"></div><div style="position:absolute;inset:0;background:repeating-linear-gradient(transparent 0 2px,rgba(0,0,0,.18) 2px 4px)"></div>`;
