// Pictures of every screen. node schermen.mjs BASE OUTDIR WxH [WxH…]
import { chrome, sl } from './chrome.mjs';
const [, , BASE, OUT, ...SZ] = process.argv, C = await chrome();
const START = `Object.assign(ST,{sound:false,music:false,voice:false,wb:1,games:12,wins:7,sk:3,ini:'DEV',named:true,coins:1840,lv:2,col:'w',tm:0,mode:'chaos',best:18250});save();document.querySelector('#tit')?.remove();0`;
const hide = `for(const k of['mnu','vs','shp','chl','hof','stk','fbk','don','end','hs','set'])document.getElementById(k)?.classList.remove('on');0`;
const S = [
  ['01-titel', null, 0],
  ['02-menu-chaos', START + `;showMenu();0`, 700],
  ['03-menu-normaal', `mnSel('normal');0`, 500], ['04-menu-toren', `mnSel('twr');0`, 600], ['05-menu-dag', `mnSel('mis');0`, 700], ['06-menu-shop', `mnSel('shop');0`, 600], ['07-menu-hof', `mnSel('hof');0`, 700], ['08-menu-stk', `mnSel('stk');0`, 600],
  ['10-vs', `showVS();0`, 1200],
  ['11-hof', hide + `;showMenu();hofOpen();0`, 900], ['12-stickers', hide + `;showMenu();ST.stk={};STK.slice(0,14).forEach(s=>ST.stk[s[0]]=1);stkOpen();0`, 700],
  ['13-shop', hide + `;showMenu();shOpen('ev');0`, 1200], ['14-shop-looks', `$('#shpT button[data-t=lk]').click();0`, 900], ['15-shop-missies', `$('#shpT button[data-t=ms]').click();0`, 700],
  ['16-feedback', hide + `;showMenu();$('#mnFb').click();0`, 600], ['17-doneren', hide + `;showMenu();$('#mnX,#mnDo,.mnX button:nth-child(2)').click();0`, 600],
  ['18-toren', hide + `;TWR.rdy.then(()=>TWR.open());0`, 1300], ['19-dagspel', `document.querySelector('#twr')?.classList.remove('on');for(const r of document.querySelectorAll('.on'))if(r.shadowRoot)r.classList.remove('on');` + hide + `;0`, 100],
  ['20-spel-begin', hide + `;ST.mode='normal';save();newGame();0`, 6500],
  ['21-spel-gekozen', `sel='e2';render();0`, 300],
  ['22-instellingen', `$('#bSet').click();0`, 400],
  ['23-spel-midden', `$('#setX').click();sel=null;g.load('r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQ1RK1 w kq - 0 6');render();hud();0`, 500],
];
await Promise.all(SZ.map(async z => {
  const [w, h] = z.split('x').map(Number), t = await C.tab(BASE, { known: true, w, h, z: w > 900 ? 1 : 2, touch: w < 900, wait: 2600 });
  for (const [n, js, ms] of S) { try { if (js) await t.X(js); await sl(ms); await t.shot(`${OUT}/${z}/${n}.jpg`) } catch (e) { console.log(z, n, String(e).slice(0, 160)) } }
  console.log(z, 'klaar, fouten:', t.errs);
}));
process.exit();
