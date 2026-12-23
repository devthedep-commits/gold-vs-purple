// Zet de game uit ../public in www/ voor de app. Zonder public/engine (Stockfish, GPL): de app gebruikt alleen ko-engine.js. Ook zonder public/stats (alleen voor de eigenaar).
const fs = require('fs'), path = require('path')
const src = path.join(__dirname, '..', 'public'), dst = path.join(__dirname, 'www')
fs.rmSync(dst, { recursive: true, force: true })
fs.cpSync(src, dst, { recursive: true, filter: s => !/[\/\\](engine|stats)([\/\\]|$)/.test(path.relative(src, s) ? '/' + path.relative(src, s) : '') })
console.log('www klaar:', fs.readdirSync(dst).join(' '))
