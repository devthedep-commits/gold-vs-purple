-- CHECK ATTACK: de statistiek leert de nieuwe spellen kennen (eerste klap, K.O. Rush, gevecht van vandaag, Face Off).
-- Draai dit een keer in de Supabase SQL-editor van het project van de game, na toestemming van de eigenaar.
-- Zonder dit bestand werkt het spel gewoon; de nieuwe spellen worden dan alleen niet geteld.
-- Er wordt niets gewist: alleen de lijst met toegestane soorten wordt langer.
begin;
alter table public.gvp_plays drop constraint if exists gvp_plays_kind_check;
alter table public.gvp_plays add constraint gvp_plays_kind_check check (kind in ('chaos','normal','tower','daily','first','rush','day','duo'));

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
  if p->>'t' = 'p' and p->>'kind' in ('chaos','normal','tower','daily','first','rush','day','duo') and (p->>'n')::int between 1 and 300 then
    insert into gvp_plays(visit, n, kind, lv, clock)
    values (i, (p->>'n')::int, p->>'kind', least(greatest(coalesce((p->>'lv')::int,0),0),9), least(greatest(coalesce((p->>'clock')::int,0),0),60))
    on conflict do nothing;
  elsif p->>'t' = 'e' and p->>'r' in ('win','lose','draw') then
    update gvp_plays set result = p->>'r', ended = now() where visit = i and n = (p->>'n')::int and result is null;
  end if;
end $$;
commit;
