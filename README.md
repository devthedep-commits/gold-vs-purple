# CHECK ATTACK — arcade chess

Het spel (public/index.html) plus de backend:

- `api/classify` — beoordeelt een zet: Stockfish 19 lite (server-side, diepte 14, multipv 2) en de zetregels van
  SchaakRoute (`lib/classify.js`, overgenomen uit schaakroute `src/lib/review.ts`): brilliant, great, best, excellent,
  good, book, inaccuracy, mistake, miss, blunder, plus gemiste briljante zetten.
- `api/game` — start/einde van een partij; slaat zetten en samenvatting op in Supabase als dat is ingesteld.
- `api/track` + `api/stats` — telt bezoek en potjes (zonder cookies of IP-adressen) en geeft de cijfers aan `/stats`; vraagt eenmalig `db/stats.sql`.
- `api/feedback` + `api/inbox` — berichten van spelers opslaan en tonen op `/stats`; vraagt eenmalig `db/feedback.sql`.
- Uitdagen: `/?c=naam-score-…` opent een uitdaging van een vriend; alles zit in de link, de server bewaart niets. `public/og.jpg` is het plaatje bij een gedeelde link.
- `api/health` — status.

Supabase (optioneel): voer `db/schema.sql` uit en zet `SUPABASE_URL` en `SUPABASE_KEY` (publishable key) in Vercel.
De tabellen staan dicht; de API praat alleen via de security-definer-functies `gvp_*`. Zonder Supabase werkt alles,
alleen zonder eval-cache en opslag.

Licentie: GPL-3.0-or-later (Stockfish en de SchaakRoute-code zijn GPL).
