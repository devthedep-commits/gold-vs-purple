// Maakt een losse speelbare kopie van de game zonder verbinding met de echte site: geen scores, geen statistieken, geen feedback. node maak.mjs DOELMAP
import fs from 'node:fs'; import path from 'node:path';
const UIT = process.argv[2], BRON = new URL('../../public/', import.meta.url).pathname; if (!UIT) throw new Error('geef een doelmap'); fs.rmSync(UIT, { recursive: true, force: true });
fs.cpSync(BRON, UIT, { recursive: true, filter: f => !/\/stats(\/|$)|og\.jpg$|\.DS_Store/.test(f) });
let s = fs.readFileSync(path.join(UIT, 'index.html'), 'utf8'); const r = (a, b) => { if (s.split(a).length !== 2) throw new Error(s.split(a).length - 1 + ' keer gevonden: ' + a.slice(0, 80)); s = s.replace(a, () => b) };
r("const API=ON_HOST?'':'https://checkattack.com';", "const API='';/* preview: niets gaat naar de echte site */");
r("async function api(path,body,ms=7000){", "async function api(path,body,ms=7000){return null;");
r("const TK=(()=>{const no={p(){},e(){}};let nw=false;", "const TK=(()=>{const no={p(){},e(){}};if(1)return no;/* preview: geen bezoektelling */let nw=false;");
r('href="/favicon.png?v=2"', 'href="favicon.png"'); r('href="/apple-touch-icon.png?v=2"', 'href="apple-touch-icon.png"');
r('<title>CHECK ATTACK</title>', '<title>Check Attack preview</title>'); r('<link rel="canonical" href="https://checkattack.com/">\n', '');
{ const m = s.match(/<meta name="claude:search" content="[^"]*">/g); if (!m || m.length !== 1) throw new Error('zoektekst ' + (m ? m.length : 0)); s = s.replace(m[0], () => `<meta name="claude:search" content="Playable preview of CHECK ATTACK, an arcade chess game in pixel art where checkmate is a punch. Modes: K.O. RUSH boss fights, TODAY'S FIGHT, FACE OFF for two players, normal and chaos chess. Scores stay on this device.">`) }
fs.writeFileSync(path.join(UIT, 'index.html'), s); const L = fs.readdirSync(UIT, { recursive: true }).filter(f => fs.statSync(path.join(UIT, f)).isFile()); console.log(L.length, 'bestanden', (L.reduce((a, f) => a + fs.statSync(path.join(UIT, f)).size, 0) / 1e6).toFixed(1), 'MB'); console.log([...new Set(L.map(f => path.extname(f)))].join(' '));
