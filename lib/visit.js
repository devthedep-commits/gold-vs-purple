// Haalt uit een verzoek wat we van een bezoek willen weten. Het IP-adres gaat alleen gehasht mee en wordt niet opgeslagen.
const { createHash } = require('crypto')
const BOT = /(?<!cu)bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|curl|wget|python|node|axios|monitor|pingdom|vercel/i
const SRC = [[/tiktok|musical_ly|bytedance/i, 'TikTok'], [/instagram/i, 'Instagram'], [/youtu\.?be/i, 'YouTube'], [/facebook|fb\.|FBAN|FBAV/i, 'Facebook'],
  [/(^|\.)(t\.co|x\.com|twitter\.com)$|^twitter$|^x$/i, 'X'], [/reddit/i, 'Reddit'], [/discord/i, 'Discord'], [/whatsapp|wa\.me/i, 'WhatsApp'], [/linkedin|lnkd/i, 'LinkedIn'],
  [/google\./i, 'Google'], [/bing\.com/i, 'Bing'], [/duckduckgo/i, 'DuckDuckGo'], [/chatgpt|openai/i, 'ChatGPT'], [/claude\.ai/i, 'Claude']]
const OWN = /(^|\.)(checkattack\.com|arcade\.stuby\.nl|gold-vs-purple[\w-]*\.vercel\.app)$/i
const named = s => { const m = SRC.find(([r]) => r.test(s)); return m ? m[1] : null }
function source(utm, ref, ua) {
  const u = String(utm || '').replace(/[^\w .-]/g, '').slice(0, 40); if (u) return named(u) || u
  const h = String(ref || '').toLowerCase().replace(/[^a-z0-9.-]/g, '').slice(0, 60).replace(/^www\./, '')
  if (h && !OWN.test(h)) return named(h) || h
  // apps geven vaak geen verwijzing mee, maar noemen zichzelf wel in de browsernaam
  const app = ua.match(/musical_ly|bytedance|tiktok|instagram|FBAN|FBAV/i)
  return app ? named(app[0]) : 'Direct'
}
function agent(ua) {
  const os = /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'ChromeOS' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Anders'
  const device = /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)) ? 'Tablet' : /iPhone|iPod|Android|Mobile/.test(ua) ? 'Telefoon' : 'Computer'
  const browser = /musical_ly|bytedance|tiktok/i.test(ua) ? 'In TikTok' : /Instagram/.test(ua) ? 'In Instagram' : /FBAN|FBAV/.test(ua) ? 'In Facebook' : /Edg/.test(ua) ? 'Edge' : /OPR|Opera/.test(ua) ? 'Opera'
    : /SamsungBrowser/.test(ua) ? 'Samsung' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Anders'
  return { os, device, browser }
}
function visit(req, b) {
  const H = req.headers || {}, ua = String(H['user-agent'] || ''), dec = s => { try { return decodeURIComponent(s) } catch { return s } }
  const ip = String(H['x-real-ip'] || H['x-forwarded-for'] || '').split(',')[0].trim()
  const c = String(H['x-vercel-ip-country'] || '')
  return { fp: createHash('sha256').update(ip + '|' + ua).digest('hex'),
    info: { src: source(b.utm, b.ref, ua), country: /^[A-Z]{2}$/.test(c) ? c : null, city: H['x-vercel-ip-city'] ? dec(String(H['x-vercel-ip-city'])) : null, ...agent(ua) } }
}
module.exports = { visit, source, agent, isBot: ua => !ua || BOT.test(ua) }
