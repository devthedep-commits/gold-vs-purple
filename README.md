# Gold vs Purple — arcade chess

Het spel (public/index.html) plus de backend:

- `api/classify` — beoordeelt een zet: Stockfish 19 lite (server-side, diepte 14, multipv 2) en de zetregels van
  SchaakRoute (`lib/classify.js`, overgenomen uit schaakroute `src/lib/review.ts`): brilliant, great, best, excellent,
  good, book, inaccuracy, mistake, miss, blunder, plus gemiste briljante zetten.
- `api/game` — start/einde van een partij; slaat zetten en samenvatting op in Supabase als dat is ingesteld.
- `api/health` — status.

Supabase (optioneel): voer `db/schema.sql` uit en zet `SUPABASE_URL` en `SUPABASE_KEY` (publishable key) in Vercel.
De tabellen staan dicht; de API praat alleen via de security-definer-functies `gvp_*`. Zonder Supabase werkt alles,
alleen zonder eval-cache en opslag.

Licentie: GPL-3.0-or-later (Stockfish en de SchaakRoute-code zijn GPL).
