// Contact sheet. node blad.mjs OUT.jpg COLS CELLWIDTH file…
import fs from 'node:fs'; import path from 'node:path'; import { chrome, sl } from './chrome.mjs';
const [, , O, C, W, ...F] = process.argv, c = await chrome(), t = await c.tab('about:blank', { w: C * (+W + 8), h: 800, z: 1, touch: false, wait: 200 });
const h = `<body style="margin:0;background:#333;font:13px sans-serif;color:#fff;display:flex;flex-wrap:wrap">` + F.map(f => `<div style="margin:4px;width:${W}px">${path.basename(path.dirname(f))}/${path.basename(f, '.jpg')}<img style="width:100%;display:block" src="data:image/jpeg;base64,${fs.readFileSync(f).toString('base64')}"></div>`).join('');
await t.ev(`document.write(${JSON.stringify(h)});document.close();new Promise(r=>setTimeout(r,700)).then(()=>0)`);
const H = await t.ev('document.body.scrollHeight'); await t.size(C * (+W + 8), H, 1, false); await sl(300); await t.shot(O, 85); process.exit();
