-- CHECK ATTACK: berichten van spelers (knop FEEDBACK in het menu), te lezen op /stats met dezelfde code.
-- Draai dit één keer in de Supabase SQL-editor van het project van de game, na db/stats.sql.
-- who is een hash met het zout van die dag, anders gemaakt dan bij gvp_visits: een bericht of e-mailadres is niet aan een bezoek te koppelen.
create table if not exists public.gvp_feedback (
  id uuid primary key default gen_random_uuid(), at timestamptz not null default now(), who text not null,
  kind text not null check (kind in ('bug','idea','love')), body text not null check (char_length(body) between 1 and 500),
  email text check (char_length(email) <= 120), country text, device text, os text, browser text
);
create index if not exists gvp_feedback_at on public.gvp_feedback (at);
alter table public.gvp_feedback enable row level security;

-- antwoord: 'ok', 'limit' (5 per persoon per dag, 500 per dag in totaal) of 'bad'
create or replace function public.gvp_feedback_add(p jsonb, p_fp text default '') returns text
language plpgsql security definer set search_path = public as $$
declare d date := (now() at time zone 'Europe/Amsterdam')::date; z text; w text; b text := btrim(coalesce(p->>'body',''), E' \n\r\t'); m text := nullif(btrim(coalesce(p->>'email','')), '');
begin
  if coalesce(p->>'kind','') not in ('bug','idea','love') or char_length(b) not between 1 and 500 or char_length(m) > 120 then return 'bad'; end if;
  perform pg_advisory_xact_lock(hashtext('gvp_feedback'));
  delete from gvp_salts where day < d;
  insert into gvp_salts values (d, gen_random_uuid()::text || gen_random_uuid()::text) on conflict do nothing;
  select salt into z from gvp_salts where day = d;
  w := left(encode(sha256(convert_to('feedback' || z || coalesce(p_fp,''), 'UTF8')), 'hex'), 20);
  if (select count(*) from gvp_feedback where who = w) >= 5 or (select count(*) from gvp_feedback where at > now() - interval '1 day') >= 500 then return 'limit'; end if;
  insert into gvp_feedback(who, kind, body, email, country, device, os, browser)
  values (w, p->>'kind', b, m, left(p->>'country',2), left(p->>'device',20), left(p->>'os',20), left(p->>'browser',30));
  return 'ok';
end $$;

-- zonder de juiste code: null. Met p_del wordt eerst dat bericht gewist.
create or replace function public.gvp_feedback_list(p_key text, p_del uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from gvp_config where k = 'stats' and v = encode(sha256(convert_to(coalesce(p_key,''), 'UTF8')), 'hex')) then return null; end if;
  if p_del is not null then delete from gvp_feedback where id = p_del; end if;
  return jsonb_build_object('n', (select count(*) from gvp_feedback), 'list', (select coalesce(jsonb_agg(to_jsonb(x) - 'who' order by x.at desc), '[]') from (select * from gvp_feedback order by at desc limit 200) x));
end $$;
revoke all on function public.gvp_feedback_add(jsonb, text), public.gvp_feedback_list(text, uuid) from public;
grant execute on function public.gvp_feedback_add(jsonb, text), public.gvp_feedback_list(text, uuid) to anon, authenticated;
