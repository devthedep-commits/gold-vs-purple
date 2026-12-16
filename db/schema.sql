-- Gold vs Purple: eval-cache, partijen en beoordeelde zetten.
-- Tabellen staan dicht (RLS aan, geen policies). De API praat alleen via deze functies (security definer).
create table if not exists public.gvp_evals (
  epd text not null, depth int not null, eval jsonb not null, created_at timestamptz not null default now(),
  primary key (epd, depth)
);
create table if not exists public.gvp_games (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(), finished_at timestamptz,
  player_color text not null check (player_color in ('w','b')), level int not null check (level between 1 and 4),
  result text check (result in ('win','lose','draw','unknown')), pgn text,
  accuracy numeric(5,2), brilliants int, greats int, mistakes int, blunders int, misses int
);
create table if not exists public.gvp_moves (
  game_id uuid not null references public.gvp_games(id) on delete cascade,
  ply int not null, by text not null check (by in ('me','bot')),
  san text not null, uci text not null, side text not null, cls text not null,
  loss numeric(6,2), accuracy numeric(6,2), best_san text, missed_brilliant boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (game_id, ply)
);
alter table public.gvp_evals enable row level security;
alter table public.gvp_games enable row level security;
alter table public.gvp_moves enable row level security;

create or replace function public.gvp_get_eval(p_epd text, p_depth int) returns jsonb
language sql stable security definer set search_path = public as $$
  select eval from gvp_evals where epd = p_epd and depth >= p_depth order by depth desc limit 1
$$;
create or replace function public.gvp_put_eval(p_epd text, p_depth int, p_eval jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if length(p_epd) > 100 or pg_column_size(p_eval) > 4000 then return; end if;
  insert into gvp_evals(epd, depth, eval) values (p_epd, p_depth, p_eval) on conflict (epd, depth) do nothing;
end $$;
create or replace function public.gvp_start_game(p_color text, p_level int) returns uuid
language sql security definer set search_path = public as $$
  insert into gvp_games(player_color, level) values (p_color, p_level) returning id
$$;
create or replace function public.gvp_log_move(p_game uuid, p_ply int, p_move jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_ply < 0 or p_ply > 1000 then return; end if;
  insert into gvp_moves(game_id, ply, by, san, uci, side, cls, loss, accuracy, best_san, missed_brilliant)
  select p_game, p_ply, p_move->>'by', left(p_move->>'san', 10), left(p_move->>'uci', 5), p_move->>'side', p_move->>'cls',
         (p_move->>'loss')::numeric, (p_move->>'accuracy')::numeric, left(p_move->>'best_san', 10), coalesce((p_move->>'missed_brilliant')::boolean, false)
  where exists (select 1 from gvp_games where id = p_game and finished_at is null)
  on conflict (game_id, ply) do nothing;
end $$;
create or replace function public.gvp_finish_game(p_game uuid, p_result text, p_pgn text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s jsonb;
begin
  with mine as (select * from gvp_moves where game_id = p_game and by = 'me' and cls <> 'book'),
  acc as (select case when count(*) = 0 then null else
            ((avg(accuracy) + count(*) / sum(1 / greatest(1, accuracy))) / 2) end as a from mine)
  update gvp_games g set finished_at = now(), result = p_result, pgn = left(p_pgn, 20000),
    accuracy = (select a from acc),
    brilliants = (select count(*) from mine where cls = 'brilliant'), greats = (select count(*) from mine where cls = 'great'),
    mistakes = (select count(*) from mine where cls = 'mistake'), blunders = (select count(*) from mine where cls = 'blunder'),
    misses = (select count(*) from mine where cls = 'miss')
  where g.id = p_game and g.finished_at is null
  returning jsonb_build_object('stored', true, 'accuracy', accuracy, 'brilliants', brilliants, 'greats', greats,
    'mistakes', mistakes, 'blunders', blunders, 'misses', misses) into s;
  return coalesce(s, jsonb_build_object('stored', false));
end $$;
revoke all on function public.gvp_get_eval, public.gvp_put_eval, public.gvp_start_game, public.gvp_log_move, public.gvp_finish_game from public;
grant execute on function public.gvp_get_eval, public.gvp_put_eval, public.gvp_start_game, public.gvp_log_move, public.gvp_finish_game to anon, authenticated;
