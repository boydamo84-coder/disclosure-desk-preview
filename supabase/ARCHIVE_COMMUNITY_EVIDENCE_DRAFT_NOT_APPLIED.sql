-- Development candidate. Separate activation from Community Research and file publishing.
begin;
create schema dd_archive_private;
revoke all on schema dd_archive_private from public, anon, authenticated;
grant usage on schema dd_archive_private to anon, authenticated;

create table dd_archive_private.settings (
 singleton boolean primary key default true check (singleton),
 enabled boolean not null default false,
 discussion_section_id uuid references public.dd_forum_sections(id) on delete set null
);
insert into dd_archive_private.settings default values;
create table dd_archive_private.case_registry (
 record_id text primary key check(record_id ~ '^[a-z0-9][a-z0-9-]{1,149}$'),
 case_id text not null check(case_id ~ '^[a-z0-9][a-z0-9-]{1,149}$'),
 title text not null check(length(title) between 1 and 300),
 active boolean not null default true
);
create table dd_archive_private.contributors (
 member_id uuid primary key references auth.users(id) on delete cascade,
 public_id uuid not null unique default gen_random_uuid()
);
create table dd_archive_private.evidence (
 id uuid primary key default gen_random_uuid(),
 member_id uuid not null references dd_archive_private.contributors(member_id) on delete cascade,
 case_id text not null references dd_archive_private.case_registry(record_id),
 title text not null check(length(title) between 6 and 160),
 category text not null check(category in ('witness','press','broadcast','recording','social','official','research','alternative')),
 source_url text not null,
 source_key text not null,
 source_date text,
 attribution text not null,
 description text not null,
 quotation text,
 relevance text not null,
 share_discussion boolean not null default false,
 status text not null default 'awaiting_review'
   check(status in ('awaiting_review','source_verified','disputed','insufficient_evidence','rejected')),
 published boolean not null default false check(not published or status<>'rejected'),
 community_hold boolean not null default false check(not community_hold or not published),
 report_round integer not null default 0,
 discussion_archived boolean not null default false,
 review_note text,
 revision integer not null default 0,
 created_at timestamptz not null default now()
);
create unique index dd_archive_evidence_unique_source on dd_archive_private.evidence(case_id,source_key)
 where status<>'rejected';
create index dd_archive_evidence_case on dd_archive_private.evidence(case_id,created_at desc,id desc);
create index dd_archive_evidence_member on dd_archive_private.evidence(member_id,created_at desc);
create index dd_archive_evidence_queue on dd_archive_private.evidence(created_at,id) where status='awaiting_review';
create table dd_archive_private.votes (
 evidence_id uuid not null references dd_archive_private.evidence(id) on delete cascade,
 member_id uuid not null references auth.users(id) on delete cascade,
 primary key(evidence_id,member_id)
);
create table dd_archive_private.comments (
 id uuid primary key default gen_random_uuid(),
 evidence_id uuid not null references dd_archive_private.evidence(id) on delete cascade,
 parent_id uuid references dd_archive_private.comments(id) on delete cascade,
 member_id uuid not null references dd_archive_private.contributors(member_id) on delete cascade,
 body text not null,
 hidden boolean not null default false,
 created_at timestamptz not null default now()
);
create index dd_archive_evidence_comments on dd_archive_private.comments(evidence_id,created_at,id);
create table dd_archive_private.reports (
 id uuid primary key default gen_random_uuid(),
 member_id uuid not null references auth.users(id) on delete cascade,
 evidence_id uuid not null references dd_archive_private.evidence(id) on delete cascade,
 comment_id uuid references dd_archive_private.comments(id) on delete cascade,
 reason text not null,
 resolved boolean not null default false,
 report_round integer not null,
 created_at timestamptz not null default now(),
 unique nulls not distinct(member_id,evidence_id,comment_id,report_round)
);
create index dd_archive_evidence_reports_open on dd_archive_private.reports(created_at,id) where not resolved;
create index dd_archive_evidence_reports_threshold on dd_archive_private.reports(evidence_id,report_round,comment_id) where not resolved;
create table dd_archive_private.audit (
 id bigint generated always as identity primary key,
 actor uuid references auth.users(id) on delete set null,
 action text not null,
 evidence_id uuid,
 details jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
create index dd_archive_evidence_audit_quota on dd_archive_private.audit(actor,action,created_at desc);
create index dd_archive_evidence_audit_item on dd_archive_private.audit(evidence_id,created_at desc);
alter table dd_archive_private.settings enable row level security;
alter table dd_archive_private.case_registry enable row level security;
alter table dd_archive_private.contributors enable row level security;
alter table dd_archive_private.evidence enable row level security;
alter table dd_archive_private.votes enable row level security;
alter table dd_archive_private.comments enable row level security;
alter table dd_archive_private.reports enable row level security;
alter table dd_archive_private.audit enable row level security;
revoke all on all tables in schema dd_archive_private from public, anon, authenticated;
revoke all on all sequences in schema dd_archive_private from public, anon, authenticated;

create function dd_archive_private.plain(value text, min_length integer, max_length integer)
returns text language plpgsql immutable set search_path='' as $$
declare cleaned text:=btrim(coalesce(value,''), E' \n\r\t');
begin
 if length(cleaned)<min_length or length(cleaned)>max_length or
    translate(cleaned,E'\r\n\t','') ~ '[[:cntrl:]<>]' then
  raise exception 'Enter valid plain text within the field limits' using errcode='22023';
 end if;
 return cleaned;
end $$;

create function dd_archive_private.source_key(value text)
returns text language plpgsql immutable set search_path='' as $$
declare parts text[]; query text;
begin
 if value is null or length(value)>1600 or value ~ '[[:space:][:cntrl:]<>"`]' or position(chr(92) in value)>0 then
  raise exception 'Public HTTPS source URL required' using errcode='22023';
 end if;
 parts:=regexp_match(value,'^https://((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63})(/[^?#]*)?(?:\?([^#]*))?(?:#.*)?$','i');
 if parts is null or lower(parts[1]) ~ '(^|\.)(localhost|local|internal|onion|test|invalid)$' then
  raise exception 'Public HTTPS source URL required' using errcode='22023';
 end if;
 select string_agg(param,'&' order by param) into query from unnest(string_to_array(parts[3],'&')) item(param)
 where param<>'' and param !~* '^(utm_[a-z0-9_]+|fbclid|gclid|mc_cid|mc_eid)=';
 return 'https://'||regexp_replace(lower(parts[1]),'^www\.','')||
  rtrim(coalesce(parts[2],''),'/')||coalesce('?'||query,'');
end $$;

create function dd_archive_private.source_date(value text)
returns text language plpgsql immutable set search_path='' as $$
declare day_text text;
begin
 if coalesce(value,'')='' then return null; end if;
 if value !~ '^\d{4}(-\d{2}(-\d{2})?)?$' then
  raise exception 'Use YYYY, YYYY-MM or YYYY-MM-DD' using errcode='22023';
 end if;
 day_text:=case length(value) when 4 then value||'-01-01' when 7 then value||'-01' else value end;
 if to_char(day_text::date,'YYYY-MM-DD')<>day_text then
  raise exception 'Enter a valid source date' using errcode='22023';
 end if;
 return value;
end $$;

create function dd_archive_private.label(member uuid)
returns text language sql stable set search_path='' as $$
 select display_name from public.dd_public_names
 where user_id=member and is_public=true and display_name ~ '^[A-Za-z][A-Za-z0-9_]{2,23}$'
 and display_name !~* '(admin|moderator|support|official|verified|staff|disclosuredesk|boyddigitalstudios)';
$$;

create function dd_archive_private.discussion_subject()
returns uuid language sql stable set search_path='' as $$
 select s.id from dd_archive_private.settings cfg join public.dd_forum_sections s
 on s.id=cfg.discussion_section_id where s.status='published' and s.title='Community Archive Evidence';
$$;

-- This system-authored summary mirrors the current public Archive item.
-- Preserve independent forum moderation when the Archive item changes.
create function dd_archive_private.sync_discussion(e dd_archive_private.evidence)
returns void language plpgsql set search_path='' as $$
declare subject uuid; case_title text; body text; case_link text;
begin
 if not e.share_discussion then return; end if;
 if not e.published then
  update public.dd_forum_threads set status='removed',updated_at=clock_timestamp()
   where id=e.id and author_id is null and status='published';
  if found then update dd_archive_private.evidence set discussion_archived=true where id=e.id; end if;
  return;
 end if;
 subject:=dd_archive_private.discussion_subject();
 if subject is null then
  raise exception 'Community Archive Evidence subject is unavailable' using errcode='55000';
 end if;
 select title into strict case_title from dd_archive_private.case_registry where record_id=e.case_id;
 case_link:='https://uapdisclosuredesk.com/?dd_tab=archivePage&dd_archive_case='||e.case_id||'&dd_evidence='||e.id;
 body:='Community-submitted Archive evidence'||E'\n\n'||'Archive case: '||case_title||
  E'\n'||'Evidence: '||e.title||E'\n'||'Category: '||replace(e.category,'_',' ')||
  E'\n'||'Source: '||e.attribution||coalesce(' · '||e.source_date,'')||
  E'\n'||e.source_url||E'\n\n'||e.description||
  coalesce(E'\n\n'||'Short quotation: “'||e.quotation||'”','')||
  E'\n\n'||'Relevance to the case: '||e.relevance||
  E'\n\n'||'Review status: '||replace(e.status,'_',' ')||
  '. Source verification addresses provenance. Open the Archive entry for attribution and the current review.';
 insert into public.dd_forum_threads(id,section_id,author_id,title,body,link_url,post_tone)
 values(e.id,subject,null,left(e.title,150),body,case_link,'serious')
 on conflict(id) do update set body=excluded.body,link_url=excluded.link_url,status='published',updated_at=clock_timestamp()
  where (dd_forum_threads.status='published' or (e.discussion_archived and dd_forum_threads.status='removed'))
    and dd_forum_threads.author_id is null and dd_forum_threads.section_id=excluded.section_id;
 if e.discussion_archived then update dd_archive_private.evidence set discussion_archived=false where id=e.id; end if;
end $$;
create function dd_archive_private.remove_discussion_on_delete()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.share_discussion then
  update public.dd_forum_threads set status='removed',updated_at=clock_timestamp()
  where id=old.id and author_id is null and status='published';
 end if;
 return old;
end $$;
create trigger dd_archive_remove_discussion_after_delete
 after delete on dd_archive_private.evidence for each row
 execute function dd_archive_private.remove_discussion_on_delete();

create function dd_archive_private.provision_discussion()
returns uuid language plpgsql security definer set search_path='' as $$
declare subject uuid; linked uuid;
begin
 if auth.uid() is null or auth.jwt()->>'is_anonymous' is distinct from 'false' or
    not coalesce(public.dd_discussions_is_owner(),false) or
    not exists(select 1 from auth.users u where u.id=auth.uid()) then
  raise exception 'Moderator access required' using errcode='42501';
 end if;
 select discussion_section_id into linked from dd_archive_private.settings where singleton for update;
 subject:=dd_archive_private.discussion_subject();
 if subject is not null then return subject; end if;
 if linked is not null or exists(select 1 from public.dd_forum_sections where title='Community Archive Evidence') then
  raise exception 'The Archive discussion subject needs operator review' using errcode='55000';
 end if;
 subject:=public.dd_discussions_create_section('Community Archive Evidence',
  'Community submissions linked to individual Archive cases. Open the Archive record to inspect the source and review status.',
  'Archive research');
 if subject is null then raise exception 'Could not provision the Archive discussion subject' using errcode='55000'; end if;
 update dd_archive_private.settings set discussion_section_id=subject where singleton;
 insert into dd_archive_private.audit(actor,action,details)
 values(auth.uid(),'discussion_subject_provisioned',jsonb_build_object('section',subject));
 return subject;
end $$;

create function dd_archive_private.card(e dd_archive_private.evidence, actor uuid, reviewer boolean)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object(
  'id',e.id,'case_id',e.case_id,'case_title',r.title,'title',e.title,'category',e.category,'source_url',e.source_url,
  'source_date',e.source_date,'attribution',e.attribution,'description',e.description,'quotation',e.quotation,
  'relevance',e.relevance,'status',e.status,'published',e.published,'created_at',e.created_at,
  'own',coalesce(e.member_id=actor,false),
  'share_discussion',case when e.member_id=actor or reviewer then e.share_discussion end,
  'discussion_id',case when e.published and e.share_discussion and exists (
   select 1 from public.dd_forum_threads t join public.dd_forum_sections s on s.id=t.section_id
   where t.id=e.id and t.status='published' and s.status='published' and t.author_id is null) then e.id end,
  'revision',case when reviewer then e.revision end,
  'review_note',case when reviewer or e.member_id=actor then e.review_note end,
  'community_hold',case when reviewer or e.member_id=actor then e.community_hold end,
  'contributor',coalesce(n.label,'Community contributor'),
  'contributor_id',case when e.published and n.label is not null then c.public_id end,
  'badge',case when e.published and n.label is not null then
   case when n.approved>=15 then 'Research contributor' when n.approved>=5 then 'Source finder' else 'First published contribution' end
  end,
  'helpful', (select count(*) from dd_archive_private.votes v where v.evidence_id=e.id),
  'voted', exists(select 1 from dd_archive_private.votes v where v.evidence_id=e.id and v.member_id=actor)
 )
 from dd_archive_private.case_registry r
 join dd_archive_private.contributors c on c.member_id=e.member_id,
 lateral (select dd_archive_private.label(e.member_id) label,
   (select count(*) from dd_archive_private.evidence other
    where other.member_id=e.member_id and other.published and other.status='source_verified') approved) n
 where r.record_id=e.case_id;
$$;

create function dd_archive_private.dispatch(p_action text, p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare caller uuid; reviewer boolean:=false; target uuid; parent uuid; case_key text; result jsonb;
 item dd_archive_private.evidence; note text; next_status text; publish boolean; share_post boolean; offset_rows integer;
 source text; key text; quota_count integer; quota_window interval; body_text text; flags integer;
begin
 if not exists(select 1 from dd_archive_private.settings where enabled) then
  return jsonb_build_object('enabled',false);
 end if;
 if jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text)>12000 then
  raise exception 'Invalid request' using errcode='22023';
 end if;
 if auth.uid() is not null and auth.jwt()->>'is_anonymous'='false' and
    exists(select 1 from auth.users u where u.id=auth.uid()) then
  caller:=auth.uid();
  reviewer:=coalesce(public.dd_discussions_is_owner(),false);
 end if;
 offset_rows:=coalesce((p_data->>'offset')::integer,0);
 if offset_rows not between 0 and 50000 then raise exception 'Invalid page' using errcode='22023'; end if;
 if p_action='list' then
  select case_id into case_key from dd_archive_private.case_registry where record_id=p_data->>'case' and active;
  if case_key is null then return jsonb_build_object('enabled',true,'eligible',false); end if;
  target:=(p_data->>'focus')::uuid;
  select coalesce(jsonb_agg(dd_archive_private.card(e,caller,reviewer) order by (e.id=target) desc,e.created_at desc,e.id desc),'[]'::jsonb) into result
   from (select entry.* from dd_archive_private.evidence entry where entry.case_id=case_key
     and (entry.published or entry.member_id=caller)
     order by (entry.id=target) desc,entry.created_at desc,entry.id desc limit 20 offset offset_rows) e;
  return jsonb_build_object('enabled',true,'eligible',true,'items',result,'moderator',reviewer,'member',caller is not null,
   'can_submit',dd_archive_private.label(caller) is not null,'discussion_ready',dd_archive_private.discussion_subject() is not null);
 end if;
 if p_action='history' then
  target:=(p_data->>'contributor')::uuid;
  select coalesce(jsonb_agg(dd_archive_private.card(e,caller,false) order by e.created_at desc,e.id desc),'[]'::jsonb) into result
   from (select entry.* from dd_archive_private.evidence entry
    join dd_archive_private.contributors c on c.member_id=entry.member_id
    where c.public_id=target and entry.published and dd_archive_private.label(c.member_id) is not null
    order by entry.created_at desc,entry.id desc limit 20 offset offset_rows) e;
  return jsonb_build_object('items',result);
 end if;
 if p_action='thread' then
  target:=(p_data->>'id')::uuid;
  select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'parent_id',c.parent_id,
   'author',coalesce(dd_archive_private.label(c.member_id),'Community contributor'),
   'body',c.body,'created_at',c.created_at,'own',coalesce(c.member_id=caller,false)) order by c.created_at,c.id),'[]'::jsonb) into result
   from (select entry.* from dd_archive_private.comments entry
    join dd_archive_private.evidence e on e.id=entry.evidence_id and e.published
    where entry.evidence_id=target and not entry.hidden order by entry.created_at,entry.id limit 50 offset offset_rows) c;
  return jsonb_build_object('items',result);
 end if;
 if caller is null or p_data->>'actor' is distinct from caller::text then
  raise exception 'Registered account required' using errcode='42501';
 end if;
 if p_action in ('queue','review','audit','hide_comment','resolve_report') and not reviewer then
  raise exception 'Moderator access required' using errcode='42501';
 end if;
 if p_action='mine' then
  select coalesce(jsonb_agg(dd_archive_private.card(e,caller,false) order by e.created_at desc,e.id desc),'[]'::jsonb) into result
   from (select entry.* from dd_archive_private.evidence entry where entry.member_id=caller
    order by entry.created_at desc,entry.id desc limit 20 offset offset_rows) e;
  return jsonb_build_object('items',result);
 end if;
 if p_action='queue' then
  return jsonb_build_object(
   'items',(select coalesce(jsonb_agg(dd_archive_private.card(e,caller,true) order by e.community_hold desc,e.created_at,e.id),'[]'::jsonb)
    from (select entry.* from dd_archive_private.evidence entry where entry.status='awaiting_review' or (not entry.published and entry.status<>'rejected')
      order by entry.community_hold desc,entry.created_at,entry.id limit 20 offset offset_rows) e),
   'reports',(select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'reason',r.reason,'target',r.comment_id,
    'comment',(select body from dd_archive_private.comments where id=r.comment_id),
    'evidence',dd_archive_private.card(e,caller,true)) order by r.created_at,r.id),'[]'::jsonb)
    from (select report.* from dd_archive_private.reports report where not report.resolved
      order by report.created_at,report.id limit 20 offset offset_rows) r
    join dd_archive_private.evidence e on e.id=r.evidence_id));
 end if;
 target:=(p_data->>'id')::uuid;
 if p_action='audit' then
  return jsonb_build_object('items', (select coalesce(jsonb_agg(to_jsonb(event) order by event.created_at desc,event.id desc),'[]'::jsonb)
   from (select id,action,details,created_at,actor from dd_archive_private.audit where evidence_id=target
    order by created_at desc,id desc limit 50 offset offset_rows) event));
 end if;
 select case p_action when 'submit' then 5 when 'comment' then 12 when 'report' then 8 when 'vote' then 60 end
  into quota_count;
 if quota_count is not null then
  quota_window:=case when p_action in ('submit','report') then interval '1 day' else interval '1 hour' end;
  perform pg_advisory_xact_lock(hashtextextended(caller::text||':archive-evidence',0));
  if (select count(*) from dd_archive_private.audit a where a.actor=caller and a.action=p_action and a.created_at>now()-quota_window)>=quota_count then
   raise exception 'Rate limit reached. Try again later.' using errcode='P0001';
  end if;
 end if;
 if p_action in ('submit','comment') then
  if dd_archive_private.label(caller) is null then raise exception 'A public username is required' using errcode='42501'; end if;
  insert into dd_archive_private.contributors(member_id) values(caller) on conflict do nothing;
 end if;

 if p_action='submit' then
  select case_id into case_key from dd_archive_private.case_registry where record_id=p_data->>'case' and active;
  if case_key is null then raise exception 'Individual Archive case required' using errcode='22023'; end if;
  source:=btrim(p_data->>'source_url'); key:=dd_archive_private.source_key(source);
  if p_data ? 'share_discussion' and jsonb_typeof(p_data->'share_discussion') is distinct from 'boolean' then
   raise exception 'Invalid discussion sharing choice' using errcode='22023';
  end if;
  share_post:=coalesce((p_data->>'share_discussion')::boolean,false);
  if share_post and dd_archive_private.discussion_subject() is null then
   raise exception 'Community Archive Evidence subject is unavailable' using errcode='55000';
  end if;
  insert into dd_archive_private.evidence(member_id,case_id,title,category,source_url,source_key,source_date,attribution,description,quotation,relevance,share_discussion,published)
   values(caller,case_key,dd_archive_private.plain(p_data->>'title',6,160),p_data->>'category',source,key,
    dd_archive_private.source_date(p_data->>'source_date'),dd_archive_private.plain(p_data->>'attribution',2,140),
    dd_archive_private.plain(p_data->>'description',15,2000),nullif(dd_archive_private.plain(p_data->>'quotation',0,180),''),
    dd_archive_private.plain(p_data->>'relevance',15,1200),share_post,true) returning * into item;
  target:=item.id;
  perform dd_archive_private.sync_discussion(item);
 else
  select * into item from dd_archive_private.evidence where id=target for update;
  if not found or (not item.published and not (reviewer or (p_action='withdraw' and item.member_id=caller))) then
   raise exception 'Evidence item unavailable' using errcode='42501';
  end if;
  case p_action
   when 'review' then
    next_status:=p_data->>'status'; note:=dd_archive_private.plain(p_data->>'note',8,600);
    if jsonb_typeof(p_data->'published') is distinct from 'boolean' then
     raise exception 'Public display decision required' using errcode='22023';
    end if;
    publish:=(p_data->>'published')::boolean;
    if next_status is null or next_status not in ('awaiting_review','source_verified','disputed','insufficient_evidence','rejected') then
     raise exception 'Invalid review decision' using errcode='22023';
    end if;
    if (p_data->>'revision')::integer is distinct from item.revision then
     raise exception 'Review changed. Reload the item.' using errcode='40001';
    end if;
    result:=jsonb_build_object('before',item.status,'after',next_status,'was_public',item.published,'published',publish,'note',note);
    update dd_archive_private.evidence set status=next_status,published=publish,
     review_note=note,revision=revision+1,community_hold=(community_hold and not publish and next_status<>'rejected'),
     report_round=report_round+case when community_hold and publish then 1 else 0 end
     where id=target returning * into item;
    perform dd_archive_private.sync_discussion(item);
   when 'withdraw' then
    if item.member_id<>caller or item.status='rejected' then
     raise exception 'Only the contributor may withdraw this item' using errcode='42501';
    end if;
    update dd_archive_private.evidence set status='rejected',published=false,
     review_note='Withdrawn by contributor',community_hold=false,revision=revision+1 where id=target returning * into item;
    perform dd_archive_private.sync_discussion(item);
   when 'vote' then
    if not item.published or item.member_id=caller then raise exception 'Helpful votes require another contributor’s public evidence' using errcode='42501'; end if;
    if jsonb_typeof(p_data->'helpful') is distinct from 'boolean' then raise exception 'Helpful vote setting required' using errcode='22023'; end if;
    if (p_data->>'helpful')::boolean then
     insert into dd_archive_private.votes values(target,caller) on conflict do nothing;
    else delete from dd_archive_private.votes where evidence_id=target and member_id=caller;
    end if;
    if not found then return jsonb_build_object('ok',true,'id',target); end if;
   when 'comment' then
    if not item.published then raise exception 'Public evidence required' using errcode='42501'; end if;
    parent:=(p_data->>'parent')::uuid;
    if parent is not null and not exists(select 1 from dd_archive_private.comments
      where id=parent and evidence_id=target and not hidden and parent_id is null) then
     raise exception 'Reply target unavailable' using errcode='42501';
    end if;
    body_text:=dd_archive_private.plain(p_data->>'body',3,1000);
    insert into dd_archive_private.comments(evidence_id,parent_id,member_id,body) values(target,parent,caller,body_text)
     returning jsonb_build_object('comment',id,'reply_to',parent) into result;
   when 'report' then
    if not item.published then raise exception 'Public evidence required' using errcode='42501'; end if;
    parent:=(p_data->>'comment')::uuid;
    if (parent is null and item.member_id=caller) or
       (parent is not null and not exists(select 1 from dd_archive_private.comments
         where id=parent and evidence_id=target and not hidden and member_id<>caller)) then
     raise exception 'Report target unavailable' using errcode='42501';
    end if;
    note:=dd_archive_private.plain(p_data->>'reason',8,600);
    insert into dd_archive_private.reports(member_id,evidence_id,comment_id,reason,report_round)
    values(caller,target,parent,note,item.report_round)
     returning jsonb_build_object('report',id,'comment',parent) into result;
    select count(*) into flags from dd_archive_private.reports r
    where r.evidence_id=target and r.comment_id is not distinct from parent
      and r.report_round=item.report_round and not r.resolved;
    if flags>=5 then
     if parent is null then
      update dd_archive_private.evidence set published=false,community_hold=true,revision=revision+1,
       review_note='Five distinct registered members flagged this item. Moderator review is required.'
       where id=target returning * into item;
      perform dd_archive_private.sync_discussion(item);
     else
      update dd_archive_private.comments set hidden=true where evidence_id=target and (id=parent or parent_id=parent);
     end if;
     insert into dd_archive_private.audit(actor,action,evidence_id,details)
     values(caller,'five_flag_hold',target,jsonb_build_object('comment',parent,'flags',flags,'round',item.report_round));
    end if;
   when 'hide_comment' then
    parent:=(p_data->>'comment')::uuid;
    note:=dd_archive_private.plain(p_data->>'note',8,600);
    update dd_archive_private.comments set hidden=true where evidence_id=target and (id=parent or parent_id=parent) and not hidden;
    if not found then raise exception 'Comment unavailable' using errcode='42501'; end if;
    result:=jsonb_build_object('comment',parent,'note',note);
   when 'resolve_report' then
    parent:=(p_data->>'report')::uuid;
    note:=dd_archive_private.plain(p_data->>'note',8,600);
    update dd_archive_private.reports set resolved=true where evidence_id=target and id=parent and not resolved;
    if not found then raise exception 'Report unavailable' using errcode='42501'; end if;
    result:=jsonb_build_object('report',parent,'note',note);
   else raise exception 'Invalid evidence action' using errcode='22023';
  end case;
 end if;
 insert into dd_archive_private.audit(actor,action,evidence_id,details) values(caller,p_action,target,coalesce(result,'{}'::jsonb));
 return jsonb_build_object('ok',true,'id',target,'hidden',coalesce(flags>=5,false));
end $$;

create function public.dd_archive_evidence(p_action text,p_data jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select case when p_action='provision_discussion'
  then jsonb_build_object('section_id',dd_archive_private.provision_discussion())
  else dd_archive_private.dispatch(p_action,p_data) end;
$$;
revoke all on all functions in schema dd_archive_private from public, anon, authenticated;
revoke all on function public.dd_archive_evidence(text,jsonb) from public, anon, authenticated;
grant execute on function dd_archive_private.provision_discussion() to anon, authenticated;
grant execute on function dd_archive_private.dispatch(text,jsonb),public.dd_archive_evidence(text,jsonb) to anon, authenticated;
commit;
