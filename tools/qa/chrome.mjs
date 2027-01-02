// Small driver around headless Chrome (DevTools protocol, no packages needed).
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
export const sl = ms => new Promise(r => setTimeout(r, ms));
export async function chrome(extra = []) {
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'ca-qa-'));
  const ch = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + prof, '--hide-scrollbars', '--no-first-run', '--mute-audio', '--autoplay-policy=no-user-gesture-required', ...extra, 'about:blank'], { stdio: 'ignore' });
  /* ook bij een tijdslimiet of afbreken de browser netjes meenemen */for (const q of ['SIGALRM', 'SIGTERM', 'SIGINT', 'SIGHUP']) process.once(q, () => process.exit(1));
  process.on('exit', () => { ch.kill('SIGKILL'); try { fs.rmSync(prof, { recursive: true, force: true }) } catch {} });
  let v; for (let i = 0; i < 100 && !v; i++) try { v = await (await fetch(`http://127.0.0.1:${fs.readFileSync(prof + '/DevToolsActivePort', 'utf8').split('\n')[0]}/json/version`)).json() } catch { await sl(150) }
  const ws = new WebSocket(v.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j });
  let id = 0; const P = new Map(), H = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const p = P.get(m.id); P.delete(m.id); m.error ? p[1](new Error(JSON.stringify(m.error))) : p[0](m.result) } else H.get(m.sessionId)?.(m) };
  const send = (method, params = {}, sessionId) => new Promise((a, b) => { const i = ++id; P.set(i, [a, b]); ws.send(JSON.stringify({ id: i, method, params, sessionId })) });
  return {
    async tab(url, { w = 390, h = 844, z = 2, touch = true, reduce = false, wait = 1800, pre, known = false } = {}) {
      const { browserContextId } = await send('Target.createBrowserContext'), { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId }), { sessionId: S } = await send('Target.attachToTarget', { targetId, flatten: true });
      const errs = [], T = {}; H.set(S, m => {
        if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
        if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errs.push(m.params.args.map(a => a.description || a.value).join(' '));
        T.on?.(m);
      });
      const c = (m, p) => send(m, p, S);
      await c('Page.enable'); await c('Runtime.enable'); await c('Network.enable'); await c('Network.setBlockedURLs', { urls: ['*vercel.app*', '*checkattack.com*', '*stuby.nl*'] });
      const size = (w, h, z = 2, mobile = touch) => c('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: z, mobile });
      await size(w, h, z); if (touch) await c('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      if (reduce) await c('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      if (pre) await c('Page.addScriptToEvaluateOnNewDocument', { source: pre });
      /* known: iemand die de eerste klap al gehad heeft, anders begint het spel met die ene zet */
      if (known) await c('Page.addScriptToEvaluateOnNewDocument', { source: `try{const k='goud-vs-paars-v1';if(!localStorage.getItem(k))localStorage.setItem(k,'{"rush1":1}')}catch(e){}` });
      await c('Page.navigate', { url }); await sl(wait);
      /* antwoordt de pagina een halve minuut niet, dan zit hij vast: laat zien waar, en stop */
      const hangt = async x => { const on = T.on; T.on = m => { if (m.method === 'Debugger.paused') console.log('PAGINA HANGT in', m.params.callFrames.slice(0, 6).map(f => `${f.functionName || '?'}:${f.location.lineNumber + 1}:${f.location.columnNumber}`).join(' < ')); on?.(m) }; console.log('PAGINA ANTWOORDT NIET', x.slice(0, 160)); c('Debugger.enable').catch(() => {}); c('Debugger.pause').catch(() => {}); await sl(3000); process.exit(1) };
      const ev = async x => { const w = setTimeout(hangt, 30000, x), r = await c('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }).finally(() => clearTimeout(w)); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value };
      const X = s => ev(`__x.x(${JSON.stringify(s)})`);
      const click = async (x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await c('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }) };
      const tap = async sel => { const r = await ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;const b=e.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2,t=document.elementFromPoint(x,y);return{x,y,ok:!!t&&(e===t||e.contains(t)||t.contains(e)),t:t&&(t.id||t.className)}})()`); if (!r) throw new Error('niet gevonden: ' + sel); if (!r.ok) throw new Error(`bedekt: ${sel} door ${r.t}`); await click(r.x, r.y) };
      const key = async k => { for (const type of ['keyDown', 'keyUp']) await c('Input.dispatchKeyEvent', { type, key: k, code: k, ...(k === 'Enter' ? { text: '\r', windowsVirtualKeyCode: 13 } : k === ' ' ? { text: ' ', windowsVirtualKeyCode: 32 } : k === 'Tab' ? { windowsVirtualKeyCode: 9 } : k === 'Escape' ? { windowsVirtualKeyCode: 27 } : {}) }) };
      const shot = async (f, q = 88) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from((await c('Page.captureScreenshot', { format: 'jpeg', quality: q })).data, 'base64')) };
      return Object.assign(T, { c, ev, X, errs, size, click, tap, key, shot, nav: async (u, w = 1800) => { await c('Page.navigate', { url: u }); await sl(w) }, close: () => send('Target.disposeBrowserContext', { browserContextId }) });
    },
    stop() { ch.kill('SIGKILL') },
  };
}
