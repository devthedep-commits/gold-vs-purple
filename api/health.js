const db = require('../lib/db')
const { cors, send } = require('../lib/http')
module.exports = (req, res) => { if (cors(req, res)) return; send(res, 200, { ok: true, engine: 'Stockfish 19 lite (WASM)', classifier: 'schaakroute review.ts', db: db.enabled }) }
