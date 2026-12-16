// Build: kopieert Stockfish 19 lite (GPLv3, npm 'stockfish') naar public/engine voor Mat-Bot in de browser.
const fs = require('fs'), path = require('path')
const bin = path.dirname(require.resolve('stockfish/bin/stockfish-19-lite-single.js'))
fs.mkdirSync('public/engine', { recursive: true })
for (const f of ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm']) fs.copyFileSync(path.join(bin, f), path.join('public/engine', f))
fs.copyFileSync(path.join(bin, '..', 'Copying.txt'), 'public/engine/COPYING.txt')
fs.writeFileSync('public/engine/SOURCE.md', '# Stockfish in Gold vs Purple\n\nStockfish 19 (lite, single-threaded WASM) uit het npm-pakket `stockfish@19.0.1` (stockfish.js, Nathan Rugg), ongewijzigd.\nLicentie: GNU GPL v3 (COPYING.txt). Broncode: https://github.com/nmrugg/stockfish.js/tree/v19.0.1 en https://github.com/official-stockfish/Stockfish\n')
console.log('engine copied')
