-- Gold vs Purple: hall of fame. Draai dit één keer in de Supabase SQL-editor van het project van de game.
-- De score wordt op de server berekend uit de opgeslagen partij; van de client komen alleen de naam,
-- het aantal events, hoeveel van de klok er over was en de punten uit de events in de partij (alle drie begrensd).
create table if not exists public.gvp_scores (
  id bigserial primary key,
  game_id uuid not null unique references public.gvp_games(id) on delete cascade,
  name text not null check (name ~ '^[A-Z0-9]{1,3}$'),
  score int not null, level int not null, clock int not null default 0, result text not null,
  created_at timestamptz not null default now()
);
create index if not exists gvp_scores_score on public.gvp_scores (score desc);
alter table public.gvp_scores enable row level security;

drop function if exists public.gvp_add_score(uuid, text, int, numeric, int);
create or replace function public.gvp_add_score(p_game uuid, p_name text, p_events int, p_time_frac numeric, p_clock int, p_bonus int default 0) returns jsonb
language plpgsql security definer set search_path = public as $$
declare g record; n int; base int; s int; new_id bigint;
begin
  if p_name !~ '^[A-Z0-9]{1,3}$' then return jsonb_build_object('stored', false); end if;
  select * into g from gvp_games where id = p_game and finished_at is not null and finished_at > now() - interval '2 hours';
  if not found or g.result not in ('win','lose','draw') then return jsonb_build_object('stored', false); end if;
  select count(*) into n from gvp_moves where game_id = p_game and by = 'me';
  base := case g.result when 'win' then 5000 when 'draw' then 1500 else 0 end
        + coalesce(g.brilliants,0) * 800 + coalesce(g.greats,0) * 200
        + least(greatest(coalesce(p_events,0),0),30) * 100
        + case when g.result = 'win' then greatest(0, 40 - n) * 60 else 0 end
        + case when p_clock in (1,3,5,10) and g.result <> 'lose'
               then round(least(greatest(coalesce(p_time_frac,0),0),1) * case when g.result = 'win' then 2000 else 1000 end) else 0 end
        + least(greatest(coalesce(p_bonus,0),0),30000);
  s := base * g.level;
  if s <= 0 then return jsonb_build_object('stored', false); end if;
  insert into gvp_scores(game_id, name, score, level, clock, result)
  values (p_game, p_name, s, g.level, case when p_clock in (1,3,5,10) then p_clock else 0 end, g.result)
  on conflict (game_id) do nothing returning id into new_id;
  if new_id is null then return jsonb_build_object('stored', false); end if;
  return jsonb_build_object('stored', true, 'id', new_id, 'score', s,
    'rank', (select count(*) + 1 from gvp_scores where score > s));
end $$;

create or replace function public.gvp_top_scores() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'all',   coalesce((select jsonb_agg(x) from (select id, name, score, level, clock from gvp_scores order by score desc, id limit 10) x), '[]'::jsonb),
    'today', coalesce((select jsonb_agg(x) from (select id, name, score, level, clock from gvp_scores where created_at > now() - interval '1 day' order by score desc, id limit 10) x), '[]'::jsonb),
    'clock', coalesce((select jsonb_agg(x) from (select id, name, score, level, clock from gvp_scores where clock > 0 order by score desc, id limit 10) x), '[]'::jsonb))
$$;
revoke all on function public.gvp_add_score, public.gvp_top_scores from public;
grant execute on function public.gvp_add_score, public.gvp_top_scores to anon, authenticated;
