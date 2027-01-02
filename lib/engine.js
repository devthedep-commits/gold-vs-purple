// Stockfish 19 lite (single-threaded WASM, GPLv3) server-side, zoals schaakroute src/lib/engine.ts, maar in Node.
// Eén engine-instantie per serverless-instantie; analyses lopen in een rij.
const path = require('path')
const fs = require('fs')
const LOCAL = path.join(__dirname, 'sf', 'stockfish-19-lite-single.js')
const ENGINE_FILE = fs.existsSync(LOCAL) ? LOCAL : require.resolve('stockfish/bin/stockfish-19-lite-single.js')
let eng = null, ready = null, listener = null, chain = Promise.resolve()
/** Na een crash of vastloper: alles opnieuw opstarten bij de volgende analyse */
function reset() { try { eng && eng.terminate && eng.terminate() } catch {} eng = null; ready = null; listener = null }
process.on('unhandledRejection', e => { if (e && e.name === 'ExitStatus') reset() })
function boot() {
  if (ready) return ready
  ready = new Promise((resolve, reject) => {
    const t = setTimeout(() => { reset(); reject(new Error('engine timeout')) }, 9000)
    delete require.cache[ENGINE_FILE] // een tweede start uit hetzelfde geladen bestand geeft een kapotte motor
    eng = require(ENGINE_FILE)()
    eng.listener = line => {
      line = String(line)
      if (listener) listener(line)
      if (line.includes('readyok') && t) { clearTimeout(t); resolve(true) }
    }
    eng.processCommand('uci'); eng.processCommand('setoption name Hash value 32'); eng.processCommand('isready')
  })
  return ready
}
function analyse(fen, { depth = 12, multipv = 1, moves = [] } = {}) {
  const run = async () => {
    await boot()
    return new Promise((resolve, reject) => {
      const lines = new Map()
      const guard = setTimeout(() => { reset(); reject(new Error('engine stalled')) }, 9000)
      listener = line => {
        if (line.startsWith('info') && line.includes(' pv ')) {
          const g = k => (line.match(new RegExp(`\\b${k} (-?\\d+)`)) || [])[1]
          const mp = Number(g('multipv') || 1), cp = g('score cp'), mate = g('score mate')
          lines.set(mp, { multipv: mp, depth: Number(g('depth') || 0), cp: cp !== undefined ? Number(cp) : undefined, mate: mate !== undefined ? Number(mate) : undefined, pv: line.split(' pv ')[1].trim().split(' ') })
        } else if (line.startsWith('bestmove')) {
          listener = null
          clearTimeout(guard)
          const best = line.split(' ')[1]
          resolve({ fen, bestmove: best && best !== '(none)' ? best : null, lines: [...lines.values()].sort((a, b) => a.multipv - b.multipv) })
        }
      }
      eng.processCommand(`setoption name MultiPV value ${multipv}`)
      eng.processCommand(`position fen ${fen}${moves.length ? ' moves ' + moves.join(' ') : ''}`)
      eng.processCommand(`go depth ${depth}`)
    })
  }
  const p = chain.then(run, run); chain = p.catch(() => null); return p
}
module.exports = { analyse, boot, reset }
