-- Isolated Escape Earth rankings. No existing research/account tables are changed.
begin;
create schema if not exists dd_arcade;
revoke all on schema dd_arcade from public;
grant usage on schema dd_arcade to anon, authenticated;
create table dd_arcade.tickets (
 user_id uuid primary key references auth.users(id) on delete cascade,
 ticket uuid not null unique,
 seed integer not null check (seed between 1 and 999999),
 opened_at timestamptz not null,
 consumed boolean not null default false
);
create table dd_arcade.preferences (
 user_id uuid primary key references auth.users(id) on delete cascade,
 visible boolean not null default false
);
create table dd_arcade.scores (
 user_id uuid not null references auth.users(id) on delete cascade,
 day date not null,
 distance integer not null check (distance between 1 and 144000),
 gates integer not null check (gates between 0 and 460),
 primary key(user_id,day)
);
alter table dd_arcade.tickets enable row level security;
alter table dd_arcade.preferences enable row level security;
alter table dd_arcade.scores enable row level security;
revoke all on all tables in schema dd_arcade from public,anon,authenticated;
create index dd_arcade_scores_day_idx on dd_arcade.scores(day,distance desc);
-- Only opted-in, already-public Desk display names are projected. No user IDs,
-- ticket IDs, raw account data, replay inputs or emails cross the public read boundary.
create view dd_arcade.visible_scores with (security_barrier=true) as
 select n.display_name as name,s.day,s.distance,s.gates
 from dd_arcade.scores s join dd_arcade.preferences p using(user_id)
 join public.dd_public_names n using(user_id)
 where p.visible and n.is_public and n.display_name ~ '^[A-Za-z][A-Za-z0-9_]{2,23}$'
 and n.display_name !~* '(admin|moderator|support|official|verified|staff|disclosuredesk|boyddigitalstudios)';
revoke all on dd_arcade.visible_scores from public,anon,authenticated;
grant select on dd_arcade.visible_scores to anon,authenticated;
create function dd_arcade.public_name_v1(u uuid) returns text language sql stable set search_path='' as $$
 select display_name from public.dd_public_names where user_id=u and is_public
 and display_name ~ '^[A-Za-z][A-Za-z0-9_]{2,23}$'
 and display_name !~* '(admin|moderator|support|official|verified|staff|disclosuredesk|boyddigitalstudios)'
$$;
revoke all on function dd_arcade.public_name_v1(uuid) from public,anon,authenticated;
-- Deterministic, integer-only replay. Never accepts a client-provided distance.
-- Matches assets/uap-flight-core.js VERSION=1. Bound iterations and exact final crash tick.
create function dd_arcade.verify_v1(seed integer,taps integer[],end_tick integer) returns jsonb
language plpgsql immutable set search_path='' as $$
declare
 t integer; pos_y bigint:=360000; vy bigint:=0; d bigint:=0; gcount integer:=0;
 last_boost integer:=-99; ptr integer:=1; ti integer; prev integer:=-99; n integer;
 idx integer; i integer; gap bigint; r bigint; phase integer; drift bigint; center bigint; gx bigint;
 crashed boolean:=false;
begin
 if seed is null or seed not between 1 and 999999 or end_tick is null or end_tick not between 1 and 18000 or taps is null then return null; end if;
 n:=cardinality(taps);
 if n>3600 or coalesce(array_ndims(taps),1)<>1 or (n>0 and array_lower(taps,1)<>1) then return null; end if;
 foreach ti in array taps loop
  if ti is null or ti<1 or ti>end_tick or ti-prev<5 then return null; end if;
  prev:=ti;
 end loop;
 for t in 1..end_tick loop
  if ptr<=n and taps[ptr]=t then vy:=-10500;last_boost:=t;ptr:=ptr+1; end if;
  vy:=least(16000,vy+530);pos_y:=pos_y+vy;
  d:=d+3800+least(4200,(t/120)*180);
  if pos_y-12000<26000 or pos_y+12000>694000 then crashed:=true;
  else
   idx:=greatest(0,((d+110000-720000)/315000)::integer);
   for i in greatest(0,idx-1)..idx+1 loop
    gap:=greatest(164000,270000-i*3200);
    r:=mod(seed::bigint*78901+i::bigint*15485863+i::bigint*i*7919,1000003);
    phase:=mod(t+i*23,120);
    drift:=case when i>=8 then (case when phase<=60 then phase else 120-phase end)*700-21000 else 0 end;
    center:=greatest(gap/2+39000,least(720000-gap/2-39000,360000+(mod(r,241)-120)*1000+drift));
    gx:=720000+i::bigint*315000-d;
    if 131000>gx and 89000<gx+66000 and (pos_y-12000<center-gap/2 or pos_y+12000>center+gap/2) then crashed:=true;exit;end if;
   end loop;
  end if;
  if not crashed then
   while 720000+gcount::bigint*315000+66000<d+89000 loop gcount:=gcount+1;end loop;
   if t=18000 then crashed:=true;end if;
  end if;
  if crashed then
   if t<>end_tick or ptr<>n+1 then return null;end if;
   return jsonb_build_object('distance',d/1000,'gates',gcount,'tick',t);
  end if;
 end loop;
 return null;
end $$;
revoke all on function dd_arcade.verify_v1(integer,integer[],integer) from public,anon,authenticated;

create function dd_arcade.pilot_v1() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); n text; v boolean;
begin
 if u is null then return jsonb_build_object('eligible',false,'visible',false);end if;
 n:=dd_arcade.public_name_v1(u);
 select visible into v from dd_arcade.preferences where user_id=u;
 return jsonb_build_object('eligible',n is not null,'name',n,'visible',coalesce(v,false));
end $$;
create function dd_arcade.start_v1() returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); id uuid:=gen_random_uuid(); s integer; stamp timestamptz:=clock_timestamp(); existing timestamptz;
begin
 if u is null or dd_arcade.public_name_v1(u) is null then raise exception 'Sign in with a public pilot name';end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,77101));
 select opened_at into existing from dd_arcade.tickets where user_id=u;
 if existing is not null and existing>stamp-interval '8 seconds' then raise exception 'Wait a few seconds before launching again';end if;
 -- Every pilot on a UTC day gets the same course seed.
 s:=mod(floor(extract(epoch from stamp)/86400)::bigint*7919,999999)::integer+1;
 insert into dd_arcade.tickets(user_id,ticket,seed,opened_at,consumed) values(u,id,s,stamp,false)
 on conflict(user_id) do update set ticket=excluded.ticket,seed=excluded.seed,opened_at=excluded.opened_at,consumed=false;
 return jsonb_build_object('ticket',id,'seed',s);
end $$;
create function dd_arcade.submit_v1(p_ticket uuid,p_taps integer[],p_tick integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); t dd_arcade.tickets%rowtype; v jsonb; score integer; cleared integer; stamp timestamptz:=clock_timestamp(); utc_day date;
begin
 if u is null or dd_arcade.public_name_v1(u) is null then raise exception 'Public pilot name required';end if;
 if p_tick is null or p_tick not between 1 and 18000 or p_taps is null or cardinality(p_taps)>3600 then raise exception 'Invalid replay';end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,77101));
 select * into t from dd_arcade.tickets where user_id=u and ticket=p_ticket for update;
 if not found or t.consumed or t.opened_at<stamp-interval '30 minutes' then raise exception 'Flight ticket expired or already used';end if;
 if extract(epoch from stamp-t.opened_at)+3 < p_tick::numeric/30 then raise exception 'Flight duration invalid';end if;
 -- Consume the ticket for both rejected and accepted replay results.
 update dd_arcade.tickets set consumed=true where user_id=u;
 v:=dd_arcade.verify_v1(t.seed,p_taps,p_tick);
 if v is null then return jsonb_build_object('accepted',false);end if;
 score:=(v->>'distance')::integer;cleared:=(v->>'gates')::integer;
 utc_day:=(t.opened_at at time zone 'UTC')::date;
 insert into dd_arcade.scores(user_id,day,distance,gates) values(u,utc_day,score,cleared)
 on conflict(user_id,day) do update set distance=excluded.distance,gates=excluded.gates
 where excluded.distance>dd_arcade.scores.distance;
 insert into dd_arcade.preferences(user_id,visible) values(u,true) on conflict(user_id) do update set visible=true;
 return jsonb_build_object('accepted',true,'distance',score,'gates',cleared);
end $$;
create function dd_arcade.hide_v1() returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null then raise exception 'Sign in required';end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,77101));
 insert into dd_arcade.preferences(user_id,visible) values(u,false) on conflict(user_id) do update set visible=false;
 update dd_arcade.tickets set consumed=true where user_id=u;
 return jsonb_build_object('hidden',true);
end $$;
revoke all on function dd_arcade.pilot_v1(),dd_arcade.start_v1(),dd_arcade.submit_v1(uuid,integer[],integer),dd_arcade.hide_v1() from public,anon,authenticated;
grant execute on function dd_arcade.pilot_v1() to anon,authenticated;
grant execute on function dd_arcade.start_v1(),dd_arcade.submit_v1(uuid,integer[],integer),dd_arcade.hide_v1() to authenticated;
-- Exposed RPC wrappers are security INVOKER; the narrow privileged functions
-- live outside the Data API schemas and check auth.uid() explicitly.
create function public.dd_arcade_pilot_v1() returns jsonb language sql stable security invoker set search_path='' as $$select dd_arcade.pilot_v1()$$;
create function public.dd_arcade_start_v1() returns jsonb language sql security invoker set search_path='' as $$select dd_arcade.start_v1()$$;
create function public.dd_arcade_submit_v1(p_ticket uuid,p_taps integer[],p_tick integer) returns jsonb language sql security invoker set search_path='' as $$select dd_arcade.submit_v1(p_ticket,p_taps,p_tick)$$;
create function public.dd_arcade_hide_v1() returns jsonb language sql security invoker set search_path='' as $$select dd_arcade.hide_v1()$$;
create function public.dd_arcade_ranks_v1(p_period text default 'daily') returns jsonb language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('name',numbered.name,'distance',numbered.distance) order by numbered.distance desc, numbered.name),'[]'::jsonb)
 from (select name,max(distance) as distance from dd_arcade.visible_scores
 where p_period='all' or (p_period='daily' and day=(now() at time zone 'UTC')::date)
 or (p_period='weekly' and day>=(now() at time zone 'UTC')::date-6)
 group by name order by max(distance) desc,name limit 20) numbered
$$;
revoke all on function public.dd_arcade_pilot_v1(),public.dd_arcade_start_v1(),public.dd_arcade_submit_v1(uuid,integer[],integer),public.dd_arcade_hide_v1(),public.dd_arcade_ranks_v1(text) from public,anon,authenticated;
grant execute on function public.dd_arcade_pilot_v1(),public.dd_arcade_ranks_v1(text) to anon,authenticated;
grant execute on function public.dd_arcade_start_v1(),public.dd_arcade_submit_v1(uuid,integer[],integer),public.dd_arcade_hide_v1() to authenticated;
commit;
