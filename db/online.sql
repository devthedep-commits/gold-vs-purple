-- CHECK ATTACK: online spelen tegen echte mensen. Draai dit een keer in de Supabase SQL-editor van het project van de game,
-- na toestemming van de eigenaar. Zonder dit bestand werkt de rest van het spel gewoon; ONLINE zegt dan dat het even dicht is.
-- Er wordt niets gewist. De tabel bevat alleen drie letters per speler, de zetten en de klok. Partijen gaan na twee dagen weg.
-- Alle spelregels staan in lib/online.js; hier alleen opslaan, koppelen en zorgen dat twee wijzigingen elkaar niet overschrijven (v).
begin;
create table if not exists public.gvp_online (
  id uuid primary key default gen_random_uuid(),
  pool text not null check (pool ~ '^[a-z0-9]{1,8}$'),      -- 'q5' = willekeurige tegenstander, 'vriend' = via een link
  code text unique check (code ~ '^[A-Z2-9]{6}$'),
  st text not null default 'wait' check (st in ('wait','play','done')),
  v int not null default 0,
  p1 text not null check (p1 ~ '^[0-9a-f]{32}$'), p2 text check (p2 ~ '^[0-9a-f]{32}$'),   -- geheime sleutel per speler
  seen1 timestamptz not null default now(), seen2 timestamptz,
  s jsonb not null check (pg_column_size(s) < 20000),
  created_at timestamptz not null default now(), joined_at timestamptz
);
create index if not exists gvp_online_wait on public.gvp_online (pool, created_at) where st = 'wait';
create index if not exists gvp_online_at on public.gvp_online (created_at);
alter table public.gvp_online enable row level security;
revoke all on table public.gvp_online from public, anon, authenticated;

-- wat de server van een partij ziet: de tijden als aantal milliseconden geleden
create or replace function public.gvp_on_row(r public.gvp_online) returns jsonb
language sql stable set search_path = public as $$
  select jsonb_build_object('id', r.id, 'pool', r.pool, 'code', r.code, 'st', r.st, 'v', r.v, 'p1', r.p1, 'p2', r.p2, 's', r.s,
    'now', floor(extract(epoch from clock_timestamp()) * 1000),
    'a1', floor(extract(epoch from clock_timestamp() - r.seen1) * 1000), 'a2', floor(extract(epoch from clock_timestamp() - r.seen2) * 1000),
    'aj', floor(extract(epoch from clock_timestamp() - r.joined_at) * 1000))
$$;

-- zoek een tegenstander: pak wie het langst wacht, of ga zelf in de rij staan. Nog een keer vragen mag, je houdt je plek
create or replace function public.gvp_on_join(p_who text, p_pool text, p_name text, p_s jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r gvp_online;
begin
  if p_who !~ '^[0-9a-f]{32}$' or p_pool = 'vriend' or p_name !~ '^[A-Z0-9]{1,3}$' then return null; end if;
  perform pg_advisory_xact_lock(hashtext('gvp_online_' || p_pool));       -- een voor een: twee zoekers zien elkaar altijd
  delete from gvp_online where (st = 'wait' and pool <> 'vriend' and seen1 < now() - interval '15 seconds')
    or (st = 'wait' and pool = 'vriend' and created_at < now() - interval '1 hour') or created_at < now() - interval '2 days';
  select * into r from gvp_online where p_who in (p1, p2) and pool = p_pool and st <> 'done' order by created_at desc limit 1;
  if found then
    update gvp_online set seen1 = case when p1 = p_who then now() else seen1 end, seen2 = case when p2 = p_who then now() else seen2 end
      where id = r.id returning * into r;
    return gvp_on_row(r);
  end if;
  select * into r from gvp_online where st = 'wait' and pool = p_pool and seen1 > now() - interval '8 seconds' order by created_at limit 1 for update;
  if found then
    update gvp_online set p2 = p_who, seen2 = now(), joined_at = now(), st = 'play', v = v + 1, s = jsonb_set(s, '{n,1}', to_jsonb(p_name))
      where id = r.id returning * into r;
    return gvp_on_row(r);
  end if;
  if (select count(*) from gvp_online where st = 'wait') >= 500 then return null; end if;
  insert into gvp_online(pool, p1, s) values (p_pool, p_who, p_s) returning * into r;
  return gvp_on_row(r);
end $$;

-- partij via een link: een maakt hem, de ander pakt hem met de code
create or replace function public.gvp_on_make(p_who text, p_code text, p_s jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r gvp_online;
begin
  if p_who !~ '^[0-9a-f]{32}$' or (select count(*) from gvp_online where st = 'wait') >= 500 then return null; end if;
  insert into gvp_online(pool, code, p1, s) values ('vriend', p_code, p_who, p_s) on conflict do nothing returning * into r;
  if not found then return null; end if;
  return gvp_on_row(r);
end $$;
create or replace function public.gvp_on_take(p_code text, p_who text, p_name text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r gvp_online;
begin
  if p_who !~ '^[0-9a-f]{32}$' or p_name !~ '^[A-Z0-9]{1,3}$' then return null; end if;
  select * into r from gvp_online where code = p_code for update;
  if not found then return null; end if;
  if p_who in (r.p1, r.p2) then return gvp_on_row(r); end if;
  if r.st <> 'wait' or r.created_at < now() - interval '1 hour' then return jsonb_build_object('vol', true); end if;
  update gvp_online set p2 = p_who, seen2 = now(), joined_at = now(), st = 'play', v = v + 1, s = jsonb_set(s, '{n,1}', to_jsonb(p_name))
    where id = r.id returning * into r;
  return gvp_on_row(r);
end $$;
-- wie daagt uit? Alleen kijken, nog niet meedoen
create or replace function public.gvp_on_peek(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('n', s->'n'->0, 'tm', s->'tm', 'c', s->'c', 'open', st = 'wait' and created_at > now() - interval '1 hour') from gvp_online where code = p_code
$$;

-- stand ophalen; meteen het teken van leven van deze speler
create or replace function public.gvp_on_get(p_id uuid, p_who text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r gvp_online;
begin
  update gvp_online set seen1 = case when p1 = p_who then now() else seen1 end, seen2 = case when p2 = p_who then now() else seen2 end
    where id = p_id and p_who in (p1, p2) returning * into r;
  if not found then return null; end if;
  return gvp_on_row(r);
end $$;
-- stand wegschrijven, alleen als niemand er intussen aan zat (v). p_new = de volgende partij van dezelfde twee (revanche)
create or replace function public.gvp_on_put(p_id uuid, p_who text, p_v int, p_st text, p_s jsonb, p_new jsonb default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r gvp_online;
begin
  update gvp_online set s = p_s, st = p_st, v = v + 1 where id = p_id and v = p_v and p_who in (p1, p2) returning * into r;
  if not found then return null; end if;
  if p_new is not null then
    insert into gvp_online(id, pool, st, p1, p2, seen1, seen2, joined_at, s)
    values ((p_s->>'nx')::uuid, 'vriend', 'play', r.p1, r.p2, r.seen1, r.seen2, now(), p_new) on conflict do nothing;
  end if;
  return gvp_on_row(r);
end $$;

revoke all on function public.gvp_on_row(public.gvp_online), public.gvp_on_join(text,text,text,jsonb), public.gvp_on_make(text,text,jsonb), public.gvp_on_take(text,text,text),
  public.gvp_on_peek(text), public.gvp_on_get(uuid,text), public.gvp_on_put(uuid,text,int,text,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.gvp_on_join(text,text,text,jsonb), public.gvp_on_make(text,text,jsonb), public.gvp_on_take(text,text,text),
  public.gvp_on_peek(text), public.gvp_on_get(uuid,text), public.gvp_on_put(uuid,text,int,text,jsonb,jsonb) to anon, authenticated;

-- de statistiek telt online partijen mee
alter table public.gvp_plays drop constraint if exists gvp_plays_kind_check;
alter table public.gvp_plays add constraint gvp_plays_kind_check check (kind in ('chaos','normal','tower','daily','first','rush','day','duo','online'));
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
commit;
