// King K.O. moet altijd zetten, wat er ook stukgaat: node vast.mjs BASE   (server.mjs moet draaien; ongeveer 50 seconden)
// Elk geval maakt iets kapot, doet drie zetten en kijkt of hij steeds binnen 20 seconden antwoordt.
import { chrome, sl } from './chrome.mjs'; const BASE = process.argv[2] || 'http://127.0.0.1:4402/';
const CANVAS = `(()=>{const o=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(...a){return window.__vol&&!this.isConnected?null:o.apply(this,a)}})()`;
const KAPOT = {
  'beoordeling geeft een fout': `apiDown=5;judgeLocal=()=>new Promise((_,j)=>setTimeout(()=>j(new Error('proef')),50));0`,
  'motor is gestopt': `sf.terminate();0`,
  'motor geeft onzin': `{const o=sf.onmessage;sf.onmessage=e=>o({data:String(e.data).startsWith('bestmove')?'bestmove (none)':e.data})}0`,
  'filmpje start niet': `playCS0=()=>{csOn=true;cutOn=true;throw new Error('proef')};0`,
  'filmpje blijft staan': `{const o=requestAnimationFrame.bind(window);let k=0;window.requestAnimationFrame=f=>f.name==='frame'&&++k>20?0:o(f)}0`,
  'beeld hapert zwaar': `{const o=requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>f.name==='frame'?setTimeout(()=>o(f),700):o(f)}0`,
  'telefoon zonder beeldgeheugen': `window.__vol=1;0`,
};
/* elk geval een eigen browser: een tabblad op de achtergrond staat stil. Drie tegelijk */
let fout = 0; const rij = Object.entries(KAPOT); await Promise.all([0, 1, 2].map(async () => { for (let q; q = rij.shift();) { const [naam, js] = q, C = await chrome(), t = await C.tab(BASE, { known: true, pre: CANVAS, wait: 600 }), tot = async (x, ms) => { const a = Date.now(); while (Date.now() - a < ms) { if (await t.X(x).catch(() => 0)) return Date.now() - a; await sl(60) } return -1 };
  await tot(`typeof newGame==='function'&&typeof RSH!=='undefined'`, 15000);
  await t.X(`Object.assign(ST,{sound:false,music:false,voice:false,wb:1,games:9,ini:'DEV',named:true,lv:1,tm:0,mode:'normal',col:'w'});document.querySelector('#tit')?.remove();for(const k of['mnu','vs','end'])document.getElementById(k)?.classList.remove('on');newGame();0`); await sl(700);
  /* een stelling waarin de eerste zet een dame slaat: dan komt er meteen een filmpje */
  await t.X(`(()=>{const M=['e4','e5','Nf3','Qh4'];g.reset();for(const m of M)g.move(m);hist=g.history({verbose:true});render();busy=false;csN=0;RU.n=-99})();0`); await t.X(js);
  let lang = 0, ok = true; for (const z of [`{from:'f3',to:'h4'}`, null, null]) {
    if (await tot(`!busy&&!cutOn&&!csOn&&!over&&g.turn()===pc`, 20000) < 0) { ok = false; break }
    await t.X(`(()=>{const L=g.moves({verbose:true}),q=${z},m=q?L.find(x=>x.from===q.from&&x.to===q.to):L.find(x=>!x.captured&&x.piece==='p')||L[0];m.ok5=1;playerMove(m)})();0`); await sl(80);
    const n = await tot(`over||!busy&&g.turn()===pc`, 20000); if (n < 0) { ok = false; break } lang = Math.max(lang, n) }
  if (!ok) fout++; console.log(ok ? 'goed' : 'FOUT', naam.padEnd(30), ok ? `langste beurt ${(lang / 1000).toFixed(1)} s` : 'VAST: ' + await t.X(`JSON.stringify([$('#tag').textContent,busy,csOn,cutOn,g.fen()])`)); C.stop() } }));
console.log('fout=' + fout); process.exit(fout ? 1 : 0);
