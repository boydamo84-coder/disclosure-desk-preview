-- Additive Issue #28 endpoints; only after isolated permissions/behavior checks.
-- Existing clients continue to use the existing RPCs. Public wrappers are invokers;
-- privileged implementation is in a schema not exposed through PostgREST.
begin;
create schema if not exists dd_ux_private;
revoke all on schema dd_ux_private from public, anon, authenticated;
grant usage on schema dd_ux_private to anon, authenticated;

create or replace function dd_ux_private.forum_feed(p_limit integer,p_offset integer,p_sort text,p_search text,p_tone text,p_days integer)
returns table(id uuid,title text,body text,link_url text,author_name text,is_pinned boolean,created_at timestamptz,likes bigint,dislikes bigint,is_mine boolean,my_vote smallint,post_tone text,image_url text,reply_count bigint,total_count bigint,section_id uuid,section_title text)
language plpgsql stable security definer set search_path='' as $$
begin
 if coalesce(p_limit,0) not between 1 and 20 or coalesce(p_offset,-1) not between 0 and 100000
 or coalesce(p_sort,'') not in ('popular','new','top') or length(coalesce(p_search,''))>80
 or coalesce(p_tone,'') not in ('','serious','fun') or coalesce(p_days,-1) not in (0,1,7,30,365)
 then raise exception 'Invalid discussion feed query';end if;
 return query with visible as (
 select t.id,t.section_id,s.title section_title,t.title,t.body,t.link_url,t.author_id,t.is_pinned,t.created_at,t.post_tone,t.image_url,
 (select count(*) from public.dd_forum_votes v where v.target_kind='thread' and v.target_id=t.id and v.value=1) likes,
 (select count(*) from public.dd_forum_votes v where v.target_kind='thread' and v.target_id=t.id and v.value=-1) dislikes,
 (select count(*) from public.dd_forum_replies r where r.thread_id=t.id and r.status='published') reply_count
 from public.dd_forum_threads t join public.dd_forum_sections s on s.id=t.section_id
 where t.status='published' and s.status='published'
 and (p_days=0 or t.created_at>=now()-make_interval(days=>p_days))
 and (coalesce(p_tone,'')='' or t.post_tone=p_tone)
 and (btrim(coalesce(p_search,''))='' or strpos(lower(concat_ws(' ',t.title,t.body,t.link_url,s.title,(select n.display_name from public.dd_public_names n where n.user_id=t.author_id and n.is_public))),lower(btrim(p_search)))>0)
 ), ranked as (
 select v.*,count(*) over() total_count from visible v
 order by v.is_pinned desc,
 case when p_sort='popular' then (2.0*greatest(v.likes-v.dislikes,0)+v.reply_count)/power(1.0+greatest(extract(epoch from (now()-v.created_at)),0)/86400.0,0.7) end desc nulls last,
 case when p_sort='top' then v.likes-v.dislikes end desc nulls last,
 v.created_at desc,v.id desc limit p_limit offset p_offset
 )
 select o.id,o.title,o.body,o.link_url,case when n.is_public then n.display_name else 'Community member' end,
 o.is_pinned,o.created_at,o.likes,o.dislikes,coalesce(o.author_id=auth.uid(),false),
 coalesce((select v.value from public.dd_forum_votes v where v.target_kind='thread' and v.target_id=o.id and v.voter_id=auth.uid()),0)::smallint,
 o.post_tone,o.image_url,o.reply_count,o.total_count,o.section_id,o.section_title
 from ranked o left join public.dd_public_names n on n.user_id=o.author_id
 order by o.is_pinned desc,
 case when p_sort='popular' then (2.0*greatest(o.likes-o.dislikes,0)+o.reply_count)/power(1.0+greatest(extract(epoch from (now()-o.created_at)),0)/86400.0,0.7) end desc nulls last,
 case when p_sort='top' then o.likes-o.dislikes end desc nulls last,o.created_at desc,o.id desc;
end $$;

create or replace function public.dd_discussions_global_feed_v3(p_limit integer default 10,p_offset integer default 0,p_sort text default 'popular',p_search text default '',p_tone text default '',p_days integer default 0)
returns table(id uuid,title text,body text,link_url text,author_name text,is_pinned boolean,created_at timestamptz,likes bigint,dislikes bigint,is_mine boolean,my_vote smallint,post_tone text,image_url text,reply_count bigint,total_count bigint,section_id uuid,section_title text)
language sql stable security invoker set search_path='' as $$ select * from dd_ux_private.forum_feed(p_limit,p_offset,p_sort,p_search,p_tone,p_days) $$;

create or replace function dd_ux_private.forum_replies(p_thread_id uuid,p_limit integer,p_offset integer,p_sort text)
returns table(id uuid,parent_id uuid,body text,author_name text,created_at timestamptz,likes bigint,dislikes bigint,is_mine boolean,my_vote smallint,total_count bigint)
language plpgsql stable security definer set search_path='' as $$
begin
 if p_thread_id is null or coalesce(p_limit,0) not between 1 and 100 or coalesce(p_offset,-1) not between 0 and 100000 or coalesce(p_sort,'') not in ('oldest','newest','top') then raise exception 'Invalid replies query';end if;
 return query with visible as (
 select r.id,r.parent_id,r.body,r.author_id,r.created_at,
 (select count(*) from public.dd_forum_votes v where v.target_kind='reply' and v.target_id=r.id and v.value=1) likes,
 (select count(*) from public.dd_forum_votes v where v.target_kind='reply' and v.target_id=r.id and v.value=-1) dislikes
 from public.dd_forum_replies r join public.dd_forum_threads t on t.id=r.thread_id join public.dd_forum_sections s on s.id=t.section_id
 where r.thread_id=p_thread_id and r.status='published' and t.status='published' and s.status='published'
 ), ordered as (select v.*,count(*) over() total_count from visible v
 order by case when p_sort='top' then v.likes-v.dislikes end desc nulls last,
 case when p_sort='newest' then v.created_at end desc nulls last,v.created_at asc,v.id asc limit p_limit offset p_offset)
 select o.id,o.parent_id,o.body,case when n.is_public then n.display_name else 'Community member' end,o.created_at,o.likes,o.dislikes,
 coalesce(o.author_id=auth.uid(),false),coalesce((select v.value from public.dd_forum_votes v where v.target_kind='reply' and v.target_id=o.id and v.voter_id=auth.uid()),0)::smallint,o.total_count
 from ordered o left join public.dd_public_names n on n.user_id=o.author_id
 order by case when p_sort='top' then o.likes-o.dislikes end desc nulls last,case when p_sort='newest' then o.created_at end desc nulls last,o.created_at asc,o.id asc;
end $$;
create or replace function public.dd_discussions_replies_v2(p_thread_id uuid,p_limit integer default 100,p_offset integer default 0,p_sort text default 'oldest')
returns table(id uuid,parent_id uuid,body text,author_name text,created_at timestamptz,likes bigint,dislikes bigint,is_mine boolean,my_vote smallint,total_count bigint)
language sql stable security invoker set search_path='' as $$ select * from dd_ux_private.forum_replies(p_thread_id,p_limit,p_offset,p_sort) $$;

-- Private chat: same accepted/unblocked account predicate as production history.
create or replace function dd_ux_private.chat_allowed(p_pair_id uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
 and exists(select 1 from public.dd_chat_pairs p where p.id=p_pair_id and p.status='accepted' and (p.inviter_id=auth.uid() or p.invitee_id=auth.uid())
 and not exists(select 1 from public.dd_chat_blocks b where (b.blocker_id=p.inviter_id and b.blocked_id=p.invitee_id) or (b.blocker_id=p.invitee_id and b.blocked_id=p.inviter_id)))
$$;
-- Additive author actions. Old clients see a plain deleted tombstone rather than old text.
alter table public.dd_chat_messages add column if not exists reply_to_id uuid references public.dd_chat_messages(id) on delete set null;
alter table public.dd_chat_messages add column if not exists edited_at timestamptz;
alter table public.dd_chat_messages add column if not exists deleted_at timestamptz;

create or replace function dd_ux_private.chat_history(p_pair_id uuid,p_limit integer,p_before_id uuid,p_search text)
returns table(message_id uuid,mine boolean,body text,sent_at timestamptz,edited_at timestamptz,deleted boolean,reply_to_id uuid,quote_body text)
language plpgsql stable security definer set search_path='' as $$
declare before_at timestamptz;
begin
 if not dd_ux_private.chat_allowed(p_pair_id) then raise exception 'Accepted and unblocked chat required';end if;
 if coalesce(p_limit,0) not between 1 and 100 or length(coalesce(p_search,''))>120 then raise exception 'Invalid history query';end if;
 if p_before_id is not null then select m.created_at into before_at from public.dd_chat_messages m where m.id=p_before_id and m.pair_id=p_pair_id; if not found then raise exception 'Invalid history cursor';end if;end if;
 return query select m.id,m.author_id=auth.uid(),m.body,m.created_at,m.edited_at,m.deleted_at is not null,m.reply_to_id,
 case when q.deleted_at is null then left(q.body,240) else '[Message deleted]' end
 from public.dd_chat_messages m left join public.dd_chat_messages q on q.id=m.reply_to_id and q.pair_id=m.pair_id
 where m.pair_id=p_pair_id and (p_before_id is null or (m.created_at,m.id)<(before_at,p_before_id))
 and (btrim(coalesce(p_search,''))='' or (m.deleted_at is null and strpos(lower(m.body),lower(btrim(p_search)))>0))
 order by m.created_at desc,m.id desc limit p_limit;
end $$;
create or replace function public.dd_chat_history_v2(p_pair_id uuid,p_limit integer default 100,p_before_id uuid default null,p_search text default '')
returns table(message_id uuid,mine boolean,body text,sent_at timestamptz,edited_at timestamptz,deleted boolean,reply_to_id uuid,quote_body text)
language sql stable security invoker set search_path='' as $$select * from dd_ux_private.chat_history(p_pair_id,p_limit,p_before_id,p_search)$$;

create or replace function dd_ux_private.chat_inbox()
returns table(pair_id uuid,direction text,other_username text,initial_preview text,status text,created_at timestamptz,answered_at timestamptz,contact_unavailable boolean,unread_count integer,last_preview text,last_at timestamptz,last_mine boolean)
language sql stable security definer set search_path='' as $$
 select p.pair_id,p.direction,p.other_username,p.initial_preview,p.status,p.created_at,p.answered_at,p.contact_unavailable,p.unread_count,
 case when p.status='accepted' and not p.contact_unavailable then left(m.body,100) end,
 case when p.status='accepted' and not p.contact_unavailable then m.created_at end,
 case when p.status='accepted' and not p.contact_unavailable then m.author_id=auth.uid() end
 from public.dd_chat_my_pairs() p
 left join lateral(select a.body,a.created_at,a.author_id from public.dd_chat_messages a where a.pair_id=p.pair_id and dd_ux_private.chat_allowed(p.pair_id) order by a.created_at desc,a.id desc limit 1)m on true
 order by coalesce(m.created_at,p.created_at) desc,p.pair_id desc
$$;
create or replace function public.dd_chat_my_pairs_v2()
returns table(pair_id uuid,direction text,other_username text,initial_preview text,status text,created_at timestamptz,answered_at timestamptz,contact_unavailable boolean,unread_count integer,last_preview text,last_at timestamptz,last_mine boolean)
language sql stable security invoker set search_path='' as $$select * from dd_ux_private.chat_inbox()$$;

create or replace function dd_ux_private.chat_send(p_pair_id uuid,p_body text,p_reply_to_id uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare made uuid;
begin
 if not dd_ux_private.chat_allowed(p_pair_id) then raise exception 'Chat unavailable';end if;
 if p_reply_to_id is not null and not exists(select 1 from public.dd_chat_messages m where m.id=p_reply_to_id and m.pair_id=p_pair_id and m.deleted_at is null) then raise exception 'Reply message unavailable';end if;
 -- Reuses the existing send's row lock, auth and rate limits.
 made:=public.dd_chat_send_message(p_pair_id,p_body);
 if p_reply_to_id is not null then update public.dd_chat_messages m set reply_to_id=p_reply_to_id where m.id=made and m.author_id=auth.uid() and m.pair_id=p_pair_id;end if;
 return made;
end $$;
create or replace function public.dd_chat_send_message_v2(p_pair_id uuid,p_body text,p_reply_to_id uuid default null)
returns uuid language sql security invoker set search_path='' as $$ select dd_ux_private.chat_send(p_pair_id,p_body,p_reply_to_id) $$;

create or replace function dd_ux_private.chat_change(p_pair_id uuid,p_message_id uuid,p_body text,p_delete boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare changed integer;
begin
 if not dd_ux_private.chat_allowed(p_pair_id) then raise exception 'Chat unavailable';end if;
 if p_delete is null or p_message_id is null or (not p_delete and (p_body is null or length(btrim(p_body)) not between 1 and 2000)) then raise exception 'Invalid message change';end if;
 -- Lock pair consistently with the current send; recheck blocking after lock.
 perform 1 from public.dd_chat_pairs p where p.id=p_pair_id for share;
 if not dd_ux_private.chat_allowed(p_pair_id) then raise exception 'Chat unavailable';end if;
 update public.dd_chat_messages m set body=case when p_delete then '[Message deleted]' else btrim(p_body) end,
 deleted_at=case when p_delete then now() else null end,edited_at=case when p_delete then m.edited_at else now() end
 where m.id=p_message_id and m.pair_id=p_pair_id and m.author_id=auth.uid() and m.deleted_at is null
 and (p_delete or m.created_at>now()-interval '15 minutes');
 get diagnostics changed=row_count;return changed=1;
end $$;
create or replace function public.dd_chat_change_message(p_pair_id uuid,p_message_id uuid,p_body text default null,p_delete boolean default false)
returns boolean language sql security invoker set search_path='' as $$ select dd_ux_private.chat_change(p_pair_id,p_message_id,p_body,p_delete) $$;

-- Private follow/notification state, FK cascade on account deletion. No direct grants.
create table if not exists dd_ux_private.forum_follows(
 actor_id uuid not null references auth.users(id) on delete cascade,
 target_kind text not null check(target_kind in ('section','thread')),
 target_id uuid not null,created_at timestamptz not null default now(),primary key(actor_id,target_kind,target_id));
alter table dd_ux_private.forum_follows enable row level security;
create table if not exists dd_ux_private.forum_seen(actor_id uuid primary key references auth.users(id) on delete cascade,seen_at timestamptz not null default now());
alter table dd_ux_private.forum_seen enable row level security;
revoke all on dd_ux_private.forum_follows,dd_ux_private.forum_seen from public,anon,authenticated;
create or replace function dd_ux_private.forum_follow(p_kind text,p_id uuid,p_follow boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if actor is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Registered account required';end if;
 if coalesce(p_kind,'') not in ('section','thread') or p_id is null or p_follow is null then raise exception 'Invalid follow request';end if;
 if not p_follow then delete from dd_ux_private.forum_follows f where f.actor_id=actor and f.target_kind=p_kind and f.target_id=p_id;return true;end if;
 if (p_kind='section' and not exists(select 1 from public.dd_forum_sections s where s.id=p_id and s.status='published'))
 or (p_kind='thread' and not exists(select 1 from public.dd_forum_threads t join public.dd_forum_sections s on s.id=t.section_id where t.id=p_id and t.status='published' and s.status='published'))
 then raise exception 'Follow target unavailable';end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 if (select count(*) from dd_ux_private.forum_follows f where f.actor_id=actor)>=500 then raise exception 'Follow limit reached';end if;
 insert into dd_ux_private.forum_follows(actor_id,target_kind,target_id) values(actor,p_kind,p_id) on conflict do nothing;return true;
end $$;
create or replace function public.dd_forum_set_follow(p_kind text,p_id uuid,p_follow boolean)
returns boolean language sql security invoker set search_path='' as $$select dd_ux_private.forum_follow(p_kind,p_id,p_follow)$$;
create or replace function dd_ux_private.forum_my_follows()
returns table(target_kind text,target_id uuid) language sql stable security definer set search_path='' as $$
 select f.target_kind,f.target_id from dd_ux_private.forum_follows f where f.actor_id=auth.uid() and not coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
$$;
create or replace function public.dd_forum_my_follows()
returns table(target_kind text,target_id uuid) language sql stable security invoker set search_path='' as $$select * from dd_ux_private.forum_my_follows()$$;
create or replace function dd_ux_private.forum_updates(p_limit integer)
returns table(thread_id uuid,section_id uuid,event_id uuid,event_kind text,title text,created_at timestamptz,is_unread boolean)
language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid(); seen timestamptz;
begin
 if actor is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Registered account required';end if;
 if coalesce(p_limit,0) not between 1 and 100 then raise exception 'Invalid update limit';end if;
 select v.seen_at into seen from dd_ux_private.forum_seen v where v.actor_id=actor;
 return query with events as (
 select t.id thread_id,t.section_id,t.id event_id,'New post'::text event_kind,t.title,t.created_at
 from public.dd_forum_threads t join public.dd_forum_sections s on s.id=t.section_id
 where t.status='published' and s.status='published' and t.author_id is distinct from actor and t.created_at>now()-interval '30 days'
 and (exists(select 1 from dd_ux_private.forum_follows f where f.actor_id=actor and f.created_at<=t.created_at and (f.target_kind='section' and f.target_id=t.section_id))
 or exists(select 1 from public.dd_public_names n where n.user_id=actor and n.is_public and n.display_name~'^[A-Za-z][A-Za-z0-9_]{2,23}$' and (t.title||' '||t.body)~*('(^|[^A-Za-z0-9_])@'||n.display_name||'($|[^A-Za-z0-9_])')))
 union all
 select t.id,t.section_id,r.id,'New reply'::text,t.title,r.created_at
 from public.dd_forum_replies r join public.dd_forum_threads t on t.id=r.thread_id join public.dd_forum_sections s on s.id=t.section_id
 where t.status='published' and s.status='published' and r.status='published' and r.author_id is distinct from actor and r.created_at>now()-interval '30 days'
 and (t.author_id=actor or exists(select 1 from public.dd_forum_replies parent where parent.id=r.parent_id and parent.thread_id=t.id and parent.author_id=actor and parent.status='published')
 or exists(select 1 from dd_ux_private.forum_follows f where f.actor_id=actor and f.created_at<=r.created_at and f.target_kind='thread' and f.target_id=t.id)
 or exists(select 1 from public.dd_public_names n where n.user_id=actor and n.is_public and n.display_name~'^[A-Za-z][A-Za-z0-9_]{2,23}$' and r.body~*('(^|[^A-Za-z0-9_])@'||n.display_name||'($|[^A-Za-z0-9_])')))
 )
 select e.thread_id,e.section_id,e.event_id,e.event_kind,e.title,e.created_at,e.created_at>coalesce(seen,'-infinity'::timestamptz)
 from events e order by e.created_at desc,e.event_id desc limit p_limit;
end $$;
create or replace function public.dd_forum_updates(p_limit integer default 30)
returns table(thread_id uuid,section_id uuid,event_id uuid,event_kind text,title text,created_at timestamptz,is_unread boolean)
language sql stable security invoker set search_path='' as $$select * from dd_ux_private.forum_updates(p_limit)$$;
create or replace function dd_ux_private.forum_mark_seen()
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if actor is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Registered account required';end if;
 insert into dd_ux_private.forum_seen(actor_id,seen_at) values(actor,now()) on conflict(actor_id) do update set seen_at=excluded.seen_at;return true;
end $$;
create or replace function public.dd_forum_mark_seen()
returns boolean language sql security invoker set search_path='' as $$select dd_ux_private.forum_mark_seen()$$;

-- Explicit RPC grants. No direct access to state or private message tables.
revoke all on all functions in schema dd_ux_private from public,anon,authenticated;
grant execute on function dd_ux_private.forum_feed(integer,integer,text,text,text,integer),dd_ux_private.forum_replies(uuid,integer,integer,text) to anon,authenticated;
grant execute on function dd_ux_private.chat_history(uuid,integer,uuid,text),dd_ux_private.chat_inbox(),dd_ux_private.chat_send(uuid,text,uuid),dd_ux_private.chat_change(uuid,uuid,text,boolean),dd_ux_private.forum_follow(text,uuid,boolean),dd_ux_private.forum_my_follows(),dd_ux_private.forum_updates(integer),dd_ux_private.forum_mark_seen() to authenticated;
revoke all on function public.dd_discussions_global_feed_v3(integer,integer,text,text,text,integer),public.dd_discussions_replies_v2(uuid,integer,integer,text),public.dd_chat_history_v2(uuid,integer,uuid,text),public.dd_chat_my_pairs_v2(),public.dd_chat_send_message_v2(uuid,text,uuid),public.dd_chat_change_message(uuid,uuid,text,boolean),public.dd_forum_set_follow(text,uuid,boolean),public.dd_forum_my_follows(),public.dd_forum_updates(integer),public.dd_forum_mark_seen() from public,anon,authenticated;
grant execute on function public.dd_discussions_global_feed_v3(integer,integer,text,text,text,integer),public.dd_discussions_replies_v2(uuid,integer,integer,text) to anon,authenticated;
grant execute on function public.dd_chat_history_v2(uuid,integer,uuid,text),public.dd_chat_my_pairs_v2(),public.dd_chat_send_message_v2(uuid,text,uuid),public.dd_chat_change_message(uuid,uuid,text,boolean),public.dd_forum_set_follow(text,uuid,boolean),public.dd_forum_my_follows(),public.dd_forum_updates(integer),public.dd_forum_mark_seen() to authenticated;
commit;
