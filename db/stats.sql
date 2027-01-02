-- CHECK ATTACK: bezoekstatistieken voor /stats. Draai dit één keer in de Supabase SQL-editor van het project van de game
-- en zet daarna de code (alleen de hash ervan) met de regel onderaan.
-- Geen cookies en geen IP-adressen: een bezoeker is een hash met een willekeurig dagzout. Het zout van gisteren wordt
-- gewist, dus dezelfde persoon is over dagen heen niet te herkennen.
create table if not exists public.gvp_config (k text primary key, v text not null);
create table if not exists public.gvp_salts (day date primary key, salt text not null);
create table if not exists public.gvp_visits (
  id uuid primary key, at timestamptz not null default now(), seen timestamptz not null default now(),
  vid text not null, fresh boolean not null default false,
  src text not null, country text, city text, device text, os text, browser text, secs int not null default 0
);
create index if not exists gvp_visits_at on public.gvp_visits (at);
create index if not exists gvp_visits_vid on public.gvp_visits (vid);
create table if not exists public.gvp_plays (
  visit uuid not null references public.gvp_visits(id) on delete cascade, n int not null,
  at timestamptz not null default now(), kind text not null check (kind in ('chaos','normal','tower','daily','first','rush','day','duo','online')),
  lv int not null default 0, clock int not null default 0, result text check (result in ('win','lose','draw')), ended timestamptz,
  primary key (visit, n)
);
create index if not exists gvp_plays_at on public.gvp_plays (at);
alter table public.gvp_config enable row level security;
alter table public.gvp_salts enable row level security;
alter table public.gvp_visits enable row level security;
alter table public.gvp_plays enable row level security;

-- p: { t:'v'|'t'|'p'|'e', s: bezoek-id, ... }; p_fp is een hash van adres en browser en wordt niet opgeslagen
create or replace function public.gvp_track(p jsonb, p_fp text default '') returns void
language plpgsql security definer set search_path = public as $$
declare d date := (now() at time zone 'Europe/Amsterdam')::date; z text; v text; i uuid; sec int;
begin
  if coalesce(p->>'s','') !~ '^[0-9a-f]{32}$' then return; end if;
  i := (p->>'s')::uuid;
  if p->>'t' = 'v' then
    delete from gvp_salts where day < d;
    insert into gvp_salts values (d, gen_random_uuid()::text || gen_random_uuid()::text) on conflict do nothing;
    select salt into z from gvp_salts where day = d;
    v := left(encode(sha256(convert_to(z || coalesce(p_fp,''), 'UTF8')), 'hex'), 20);
    if (select count(*) from gvp_visits where vid = v) >= 200 then return; end if;
    insert into gvp_visits(id, vid, fresh, src, country, city, device, os, browser)
    values (i, v, coalesce((p->>'fresh')::boolean, false), left(coalesce(nullif(p->>'src',''),'Direct'),60), left(p->>'country',2),
      left(p->>'city',60), left(p->>'device',20), left(p->>'os',20), left(p->>'browser',30)) on conflict do nothing;
    return;
  end if;
  sec := least(greatest(coalesce((p->>'sec')::int,0),0),86400);
  update gvp_visits set seen = now(), secs = greatest(secs, least(sec, extract(epoch from now() - at)::int + 5))
    where id = i and at > now() - interval '1 day';
  if not found then return; end if;
  if p->>'t' = 'p' and p->>'kind' in ('chaos','normal','tower','daily','first','rush','day','duo','online') and (p->>'n')::int between 1 and 300 then
    insert into gvp_plays(visit, n, kind, lv, clock)
    values (i, (p->>'n')::int, p->>'kind', least(greatest(coalesce((p->>'lv')::int,0),0),9), least(greatest(coalesce((p->>'clock')::int,0),0),60))
    on conflict do nothing;
  elsif p->>'t' = 'e' and p->>'r' in ('win','lose','draw') then
    update gvp_plays set result = p->>'r', ended = now() where visit = i and n = (p->>'n')::int and result is null;
  end if;
end $$;

-- p_days: 1 = vandaag (per uur), n = laatste n dagen, 0 = alles. Zonder de juiste code komt er niets terug.
create or replace function public.gvp_stats(p_key text, p_days int default 7) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare tz constant text := 'Europe/Amsterdam'; t1 timestamptz := now(); t0 timestamptz; q0 timestamptz; q1 timestamptz;
  today timestamptz := date_trunc('day', now() at time zone tz) at time zone tz; out jsonb;
begin
  if not exists (select 1 from gvp_config where k = 'stats' and v = encode(sha256(convert_to(coalesce(p_key,''), 'UTF8')), 'hex')) then return null; end if;
  p_days := least(greatest(coalesce(p_days,7),0),365);
  t0 := case when p_days = 0 then coalesce((select date_trunc('day', min(at) at time zone tz) at time zone tz from gvp_visits), today)
             else (date_trunc('day', now() at time zone tz) - make_interval(days => p_days - 1)) at time zone tz end;
  if p_days > 0 then
    q0 := ((t0 at time zone tz) - make_interval(days => p_days)) at time zone tz;
    q1 := ((t1 at time zone tz) - make_interval(days => p_days)) at time zone tz;
  end if;
  with v as (select * from gvp_visits where at >= t0),
  pl as (select p.*, x.country from gvp_plays p join gvp_visits x on x.id = p.visit where p.at >= t0),
  b as (select g as t from generate_series(date_trunc(case when p_days = 1 then 'hour' else 'day' end, t0 at time zone tz), t1 at time zone tz,
        case when p_days = 1 then interval '1 hour' else interval '1 day' end) g),
  vb as (select date_trunc(case when p_days = 1 then 'hour' else 'day' end, at at time zone tz) t, count(distinct vid) a, count(*) n from v group by 1),
  pb as (select date_trunc(case when p_days = 1 then 'hour' else 'day' end, at at time zone tz) t, count(*) n from pl group by 1)
  select jsonb_build_object(
    'since', (select min(at) from gvp_visits),
    'now', (select count(distinct vid) from gvp_visits where seen > now() - interval '3 minutes'),
    'cur', (select jsonb_build_object('visitors', count(distinct vid), 'visits', count(*), 'fresh', count(*) filter (where fresh),
        'secs', percentile_cont(0.5) within group (order by secs), 'players', (select count(distinct x.vid) from v x where exists (select 1 from gvp_plays p where p.visit = x.id))) from v)
      || (select jsonb_build_object('plays', count(*), 'done', count(result)) from pl),
    'prev', case when p_days = 0 or not exists (select 1 from gvp_visits where at < q1) then null else
      (select jsonb_build_object('visitors', count(distinct vid), 'visits', count(*), 'fresh', count(*) filter (where fresh),
        'secs', percentile_cont(0.5) within group (order by secs)) from gvp_visits where at >= q0 and at < q1)
      || (select jsonb_build_object('plays', count(*), 'done', count(result)) from gvp_plays where at >= q0 and at < q1) end,
    'series', (select jsonb_agg(jsonb_build_array(to_char(b.t, 'YYYY-MM-DD"T"HH24:MI'), coalesce(vb.a,0), coalesce(pb.n,0)) order by b.t) from b left join vb using (t) left join pb using (t)),
    'src',     (select coalesce(jsonb_agg(jsonb_build_array(x, n)), '[]') from (select src x, count(distinct vid) n from v group by 1 order by 2 desc, 1 limit 12) z),
    'country', (select coalesce(jsonb_agg(jsonb_build_array(x, n)), '[]') from (select coalesce(country,'?') x, count(distinct vid) n from v group by 1 order by 2 desc, 1 limit 12) z),
    'city',    (select coalesce(jsonb_agg(jsonb_build_array(x, n)), '[]') from (select coalesce(city,'?') x, count(distinct vid) n from v group by 1 order by 2 desc, 1 limit 12) z),
    'device',  (select coalesce(jsonb_agg(jsonb_build_array(x, n)), '[]') from (select coalesce(device,'?') x, count(distinct vid) n from v group by 1 order by 2 desc, 1) z),
    'os',      (select coalesce(jsonb_agg(jsonb_build_array(x, n)), '[]') from (select coalesce(os,'?') x, count(distinct vid) n from v group by 1 order by 2 desc, 1 limit 8) z),
    'browser', (select coalesce(jsonb_agg(jsonb_build_array(x, n)), '[]') from (select coalesce(browser,'?') x, count(distinct vid) n from v group by 1 order by 2 desc, 1 limit 8) z),
    'hours',   (select jsonb_agg(coalesce(n,0) order by h) from generate_series(0,23) h left join (select extract(hour from at at time zone tz)::int h, count(*) n from v group by 1) z using (h)),
    'kinds',   (select coalesce(jsonb_agg(jsonb_build_object('k', kind, 'n', n, 'win', w, 'lose', l, 'draw', d) order by n desc), '[]') from
                 (select kind, count(*) n, count(*) filter (where result='win') w, count(*) filter (where result='lose') l, count(*) filter (where result='draw') d from pl group by 1) z),
    'levels',  (select coalesce(jsonb_agg(jsonb_build_object('k', lv, 'n', n, 'win', w, 'lose', l, 'draw', d) order by lv), '[]') from
                 (select lv, count(*) n, count(*) filter (where result='win') w, count(*) filter (where result='lose') l, count(*) filter (where result='draw') d from pl where kind in ('chaos','normal') group by 1) z),
    'floors',  (select coalesce(jsonb_agg(jsonb_build_object('k', lv, 'n', n, 'win', w, 'lose', l, 'draw', d) order by lv), '[]') from
                 (select lv, count(*) n, count(*) filter (where result='win') w, count(*) filter (where result='lose') l, count(*) filter (where result='draw') d from pl where kind = 'tower' group by 1) z),
    'chess',   (select jsonb_build_object('acc', round(avg(accuracy),1), 'brilliants', coalesce(sum(brilliants),0), 'greats', coalesce(sum(greats),0), 'blunders', coalesce(sum(blunders),0)) from gvp_games where created_at >= t0 and finished_at is not null)
                 || jsonb_build_object('top', (select jsonb_build_object('name', name, 'score', score) from gvp_scores where created_at >= t0 order by score desc limit 1), 'ever', (select count(*) from gvp_games), 'everSince', (select min(created_at) from gvp_games)),
    'last',    (select coalesce(jsonb_agg(jsonb_build_object('at', at, 'src', src, 'country', country, 'city', city, 'device', device, 'os', os, 'secs', secs, 'fresh', fresh, 'live', seen > now() - interval '3 minutes',
                 'plays', (select coalesce(jsonb_agg(jsonb_build_array(kind, lv, result) order by n), '[]') from (select * from gvp_plays where visit = z.id order by n desc limit 6) y),
                 'np', (select count(*) from gvp_plays where visit = z.id)) order by at desc), '[]') from (select * from v order by at desc limit 40) z)
  ) into out;
  return out;
end $$;
revoke all on function public.gvp_track(jsonb, text), public.gvp_stats(text, int) from public;
grant execute on function public.gvp_track(jsonb, text), public.gvp_stats(text, int) to anon, authenticated;

-- De code instellen (vul de sha256 in van de code uit de link /stats#code):
-- insert into public.gvp_config values ('stats', '<sha256 van de code>') on conflict (k) do update set v = excluded.v;
