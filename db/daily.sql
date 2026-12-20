-- CHECK ATTACK: ranglijst van het dagspel. Draai dit één keer in de Supabase SQL-editor van het project van de game.
-- Per dag en per apparaat één rij met de snelste tijd. De tijd komt van de client (begrensd op 3 tot 60 seconden);
-- het spel zelf draait in de browser, dus echt narekenen kan hier niet.
create table if not exists public.gvp_daily (
  day int not null, who text not null check (who ~ '^[0-9a-f]{32}$'),
  name text not null check (name ~ '^[A-Z0-9]{1,3}$'),
  ms int not null check (ms between 3000 and 60000),
  created_at timestamptz not null default now(),
  primary key (day, who)
);
create index if not exists gvp_daily_day on public.gvp_daily (day, ms, created_at);
alter table public.gvp_daily enable row level security;

create or replace function public.gvp_daily_top(p_day int, p_who text default '') returns jsonb
language sql stable security definer set search_path = public as $$
  with r as (select who, name, ms, row_number() over (order by ms, created_at) as rank from gvp_daily where day = p_day)
  select jsonb_build_object(
    'top', coalesce((select jsonb_agg(jsonb_build_object('rank', rank, 'name', name, 'ms', ms, 'me', who = p_who) order by rank) from r where rank <= 5), '[]'::jsonb),
    'me',  (select jsonb_build_object('rank', rank, 'ms', ms) from r where who = p_who),
    'n',   (select count(*) from r))
$$;

create or replace function public.gvp_daily_add(p_day int, p_who text, p_name text, p_ms int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare today int := floor(extract(epoch from now()) / 86400);
begin
  -- een dag speling: de dag loopt op de klok van de speler
  if p_day between today - 1 and today + 1 and p_who ~ '^[0-9a-f]{32}$' and p_name ~ '^[A-Z0-9]{1,3}$' and p_ms between 3000 and 60000 then
    insert into gvp_daily(day, who, name, ms) values (p_day, p_who, p_name, p_ms)
    on conflict (day, who) do update set name = excluded.name, ms = least(gvp_daily.ms, excluded.ms),
      created_at = case when excluded.ms < gvp_daily.ms then now() else gvp_daily.created_at end;
  end if;
  return gvp_daily_top(p_day, p_who);
end $$;
revoke all on function public.gvp_daily_top(int, text), public.gvp_daily_add(int, text, text, int) from public;
grant execute on function public.gvp_daily_top(int, text), public.gvp_daily_add(int, text, text, int) to anon, authenticated;
