-- DRAFT ONLY: disposable test databases. Not a migration. No production execution.
-- Text-only pilot. No attachment storage, external fetch, or access to private W.NE tables.
begin;
create table public.dd_cr2_submissions (
 id uuid primary key default gen_random_uuid(),
 author_id uuid not null default auth.uid(),
 -- A random client request token identifies one publication attempt.
 -- Keep it private, retain it after withdrawal and never permit client updates.
 request_token uuid not null default gen_random_uuid() unique,
 expected_account uuid not null default auth.uid(),
 check (expected_account=author_id),
 author_label text not null check (char_length(btrim(author_label)) between 1 and 80),
 title text not null check (char_length(btrim(title)) between 1 and 160),
 abstract text not null check (char_length(btrim(abstract)) between 1 and 1500),
 category text not null check (category in ('Case analysis','Document analysis','Scientific research','Historical research','FOIA research','Other research')),
 body_text text not null check (char_length(btrim(body_text)) between 1 and 120000),
 references_text text not null default '' check (char_length(references_text)<=20000),
 consent boolean not null check(consent),
 status text not null default 'pending' check(status in ('pending','published','flagged','rejected','withdrawn')),
 revision_of uuid references public.dd_cr2_submissions(id),
 created_at timestamptz not null default now(),
 reviewed_at timestamptz,
 check (octet_length(body_text)+octet_length(references_text)<=180000)
);
create index dd_cr2_author_idx on public.dd_cr2_submissions(author_id,created_at desc);
create index dd_cr2_public_idx on public.dd_cr2_submissions(status,created_at desc);
create table public.dd_cr2_reactions (
 report_id uuid not null references public.dd_cr2_submissions(id),
 member_id uuid not null default auth.uid(),
 reaction smallint not null check(reaction in (-1,1)),
 primary key(report_id,member_id)
);
create table public.dd_cr2_comments (
 id uuid primary key default gen_random_uuid(),
 report_id uuid not null references public.dd_cr2_submissions(id),
 member_id uuid not null default auth.uid(),
 author_label text not null check(char_length(btrim(author_label)) between 1 and 80),
 body_text text not null check(char_length(btrim(body_text)) between 1 and 2000),
 rules_accepted boolean not null default false check(rules_accepted),
 created_at timestamptz not null default now(),
 status text not null default 'visible' check(status in ('visible','removed')),
 removed_at timestamptz,
 check((status='visible' and removed_at is null) or (status='removed' and removed_at is not null))
);
create index dd_cr2_comments_report_idx on public.dd_cr2_comments(report_id,created_at);
create index dd_cr2_comments_member_time on public.dd_cr2_comments(member_id,created_at desc);
alter table public.dd_cr2_submissions enable row level security;
alter table public.dd_cr2_reactions enable row level security;
alter table public.dd_cr2_comments enable row level security;
revoke all on public.dd_cr2_submissions,public.dd_cr2_reactions,public.dd_cr2_comments from public,anon,authenticated;
-- Clients cannot assign author/member UUID, status, timestamps, or moderation outcomes.
grant select(id,author_label,title,abstract,category,body_text,references_text,status,revision_of,created_at,reviewed_at)
 on public.dd_cr2_submissions to anon,authenticated;
grant insert(title,abstract,category,body_text,references_text,consent,revision_of,request_token,expected_account)
 on public.dd_cr2_submissions to authenticated;
grant select(report_id,reaction) on public.dd_cr2_reactions to anon,authenticated;
grant insert(report_id,reaction),update(reaction),delete on public.dd_cr2_reactions to authenticated;
grant select(id,report_id,author_label,body_text,created_at,status) on public.dd_cr2_comments to anon,authenticated;
grant insert(report_id,body_text,rules_accepted) on public.dd_cr2_comments to authenticated;
create policy dd_cr2_public_read on public.dd_cr2_submissions for select to anon,authenticated using(status='published');
create policy dd_cr2_author_read on public.dd_cr2_submissions for select to authenticated using(author_id=(select auth.uid()) and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false');
-- Initial insert policy is replaced below by the checked revision trigger.
create policy dd_cr2_submit on public.dd_cr2_submissions for insert to authenticated
 with check(author_id=(select auth.uid()) and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false' and status='pending' and revision_of is null);
create policy dd_cr2_react_read on public.dd_cr2_reactions for select to anon,authenticated
 using(exists(select 1 from public.dd_cr2_submissions s where s.id=report_id and s.status='published'));
create policy dd_cr2_react_insert on public.dd_cr2_reactions for insert to authenticated
 with check(member_id=(select auth.uid()) and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false' and exists(select 1 from public.dd_cr2_submissions s where s.id=report_id and s.status='published'));
create policy dd_cr2_react_update on public.dd_cr2_reactions for update to authenticated
 using(member_id=(select auth.uid()) and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false' and exists(select 1 from public.dd_cr2_submissions s where s.id=report_id and s.status='published'))
 with check(member_id=(select auth.uid()) and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false' and exists(select 1 from public.dd_cr2_submissions s where s.id=report_id and s.status='published'));
create policy dd_cr2_react_delete on public.dd_cr2_reactions for delete to authenticated
 using(member_id=(select auth.uid()) and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false');
create policy dd_cr2_comment_read on public.dd_cr2_comments for select to anon,authenticated
 using(status='visible' and exists(select 1 from public.dd_cr2_submissions s where s.id=report_id and s.status='published'));
create policy dd_cr2_comment_insert on public.dd_cr2_comments for insert to authenticated
 with check(member_id=(select auth.uid()) and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false' and status='visible' and exists(select 1 from public.dd_cr2_submissions s where s.id=report_id and s.status='published'));
-- Second-stage draft: privileged operations are in a non-exposed schema.
create schema dd_cr2_private;
revoke all on schema dd_cr2_private from public,anon,authenticated;
grant usage on schema dd_cr2_private to authenticated;
-- Independent database kill switch: applying the draft cannot enable publishing.
create table dd_cr2_private.publication_settings (
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false
);
insert into dd_cr2_private.publication_settings(singleton,enabled) values(true,false);
alter table dd_cr2_private.publication_settings enable row level security;
revoke all on dd_cr2_private.publication_settings from public,anon,authenticated;
create table dd_cr2_private.audit (
 id bigint generated always as identity primary key,
 actor uuid not null,
 report_id uuid not null references public.dd_cr2_submissions(id),
 action text not null,
 comment_id uuid references public.dd_cr2_comments(id),
 review_round integer check(review_round>0),
 reason text not null default '',
 occurred_at timestamptz not null default clock_timestamp()
);
create unique index dd_cr2_audit_emergency_round on dd_cr2_private.audit(report_id,review_round) where action='emergency_hide';
alter table dd_cr2_private.audit enable row level security;
revoke all on dd_cr2_private.audit from public,anon,authenticated;
alter table public.dd_cr2_submissions add column version_no integer not null default 1 check(version_no between 1 and 100);
grant select(version_no) on public.dd_cr2_submissions to anon,authenticated;
alter table public.dd_cr2_submissions add column flag_round integer not null default 1 check(flag_round>0);
create table dd_cr2_private.flags (
 report_id uuid not null references public.dd_cr2_submissions(id),
 flag_round integer not null,
 reporter uuid not null,
 reason text not null check(char_length(btrim(reason)) between 1 and 1000),
 created_at timestamptz not null default clock_timestamp(),
 primary key(report_id,flag_round,reporter)
);
create index dd_cr2_flags_reporter_time on dd_cr2_private.flags(reporter,created_at);
alter table dd_cr2_private.flags enable row level security;
revoke all on dd_cr2_private.flags from public,anon,authenticated;
create unique index dd_cr2_one_successor on public.dd_cr2_submissions(revision_of)
 where revision_of is not null and status in ('pending','published','flagged');
-- Resolve identity from the authenticated session only; no client UUID accepted.
create function dd_cr2_private.member()
returns uuid language plpgsql stable set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','true')<>'false' then
  raise exception 'Member access required' using errcode='42501';
 end if;
 return actor;
end $$;
create function dd_cr2_private.owner()
returns uuid language plpgsql stable set search_path='' as $$
declare actor uuid:=dd_cr2_private.member();
begin
 if not exists(select 1 from public.dd_forum_owner_admins a where a.user_id=actor) then
  raise exception 'Moderator access required' using errcode='42501';
 end if;
 return actor;
end $$;
-- Server-derived opted-in public label; username privacy/rename lifecycle is a release gate.
create function dd_cr2_private.public_label()
returns text language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=dd_cr2_private.member(); label text;
begin
 select n.display_name into label from public.dd_public_names n
 where n.user_id=actor and n.is_public=true;
 if label is null or label !~ '^[A-Za-z][A-Za-z0-9_]{2,23}$'
 or label ~* '(admin|moderator|support|official|verified|staff|disclosuredesk|boyddigitalstudios|uapdisclosuredesk)' then
  raise exception 'A valid public username is required' using errcode='42501';
 end if;
 return label;
end $$;
-- One bounded counter row per member. No IP address or per-reaction history.
-- 60 successful set/change calls in an anchored 24-hour window, 12 per minute.
-- Clearing an existing reaction is always allowed, but re-inserting costs quota.
create table dd_cr2_private.reaction_quota (
 member_id uuid primary key,
 window_started timestamptz not null,
 changes integer not null check(changes between 1 and 60),
 burst_started timestamptz not null,
 burst_changes integer not null check(burst_changes between 1 and 12)
);
alter table dd_cr2_private.reaction_quota enable row level security;
revoke all on dd_cr2_private.reaction_quota from public,anon,authenticated;
create function dd_cr2_private.before_reaction()
returns trigger language plpgsql security definer set search_path='' as $$
declare actor uuid:=dd_cr2_private.member(); t timestamptz:=clock_timestamp(); changed integer;
begin
 if new.member_id<>actor or (TG_OP='UPDATE' and (old.member_id<>actor or new.report_id<>old.report_id)) then
  raise exception 'Invalid reaction identity' using errcode='42501';
 end if;
 -- Serialize first, then calculate time; concurrent calls cannot reset a counter.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text,93275));
 t:=clock_timestamp();
 insert into dd_cr2_private.reaction_quota as q(member_id,window_started,changes,burst_started,burst_changes)
 values(actor,t,1,t,1)
 on conflict(member_id) do update set
  window_started=case when q.window_started<=t-interval '24 hours' then t else q.window_started end,
  changes=case when q.window_started<=t-interval '24 hours' then 1 else q.changes+1 end,
  burst_started=case when q.burst_started<=t-interval '1 minute' then t else q.burst_started end,
  burst_changes=case when q.burst_started<=t-interval '1 minute' then 1 else q.burst_changes+1 end
 where (q.changes<60 or q.window_started<=t-interval '24 hours')
  and (q.burst_changes<12 or q.burst_started<=t-interval '1 minute');
 get diagnostics changed=row_count;
 if changed<>1 then raise exception 'Reaction limit reached. Try again later.' using errcode='PT429'; end if;
 return new;
end $$;
create trigger dd_cr2_check_reaction before insert or update on public.dd_cr2_reactions
 for each row execute function dd_cr2_private.before_reaction();
create function dd_cr2_private.before_comment()
returns trigger language plpgsql security definer set search_path='' as $$
declare actor uuid:=dd_cr2_private.member(); t timestamptz;
begin
 if new.member_id<>actor then raise exception 'Invalid comment identity' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text,93274));
 t:=clock_timestamp();
 new.body_text:=btrim(new.body_text);
 if new.body_text is null or new.body_text!~'[^[:space:]]' or char_length(new.body_text)>2000
  or new.body_text~'[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]' then
  raise exception 'Invalid comment text' using errcode='22023';
 end if;
 if exists(select 1 from public.dd_cr2_comments where member_id=actor and report_id=new.report_id
  and created_at>t-interval '10 minutes' and lower(btrim(regexp_replace(body_text,'[[:space:]]+',' ','g')))=lower(btrim(regexp_replace(new.body_text,'[[:space:]]+',' ','g')))) then
  raise exception 'Repeated comment. Try again later.' using errcode='PT409';
 end if;
 if (select count(*) from public.dd_cr2_comments where member_id=actor and created_at>t-interval '10 minutes')>=5
 or (select count(*) from public.dd_cr2_comments where member_id=actor and created_at>t-interval '24 hours')>=20 then
  raise exception 'Comment limit reached. Try again later.' using errcode='PT429';
 end if;
 new.author_label:=dd_cr2_private.public_label();
 new.created_at:=t;
 return new;
end $$;
create trigger dd_cr2_check_comment before insert on public.dd_cr2_comments
 for each row execute function dd_cr2_private.before_comment();
-- Article scanner: typed JSON grammar, not HTML, no attributes or URLs.
-- All strings are data and must be rendered as text, never markup. Plain text
-- existing clients remain safe because the reader uses textContent.
create function dd_cr2_private.article_node(n jsonb, depth integer)
returns integer language plpgsql immutable set search_path='' as $$
declare c jsonb; tally integer:=1; tag text;
begin
 if depth>20 then raise exception 'Article structure is too deep' using errcode='22023'; end if;
 if jsonb_typeof(n)='string' then
  if (n #>> '{}') ~ '[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]' then raise exception 'Invalid article text' using errcode='22023'; end if;
  return 1;
 end if;
 if jsonb_typeof(n) is distinct from 'object' then raise exception 'Invalid article node' using errcode='22023'; end if;
 if (select count(*) from jsonb_object_keys(n))<>2 or jsonb_typeof(n->'tag') is distinct from 'string' or jsonb_typeof(n->'children') is distinct from 'array' then
  raise exception 'Unsupported article attributes' using errcode='22023';
 end if;
 tag:=n->>'tag';
 if tag not in ('div','p','h1','h2','h3','h4','h5','h6','strong','b','em','i','u','s','del','blockquote','ul','ol','li','table','thead','tbody','tfoot','tr','th','td','br','hr','pre','code','sub','sup')
 or (tag in ('br','hr') and jsonb_array_length(n->'children')<>0) then
  raise exception 'Unsupported article element' using errcode='22023';
 end if;
 for c in select value from jsonb_array_elements(n->'children') loop
  tally:=tally+dd_cr2_private.article_node(c,depth+1);
  if tally>5000 then raise exception 'Article structure is too complex' using errcode='22023'; end if;
 end loop;
 return tally;
end $$;
create function dd_cr2_private.scan_article(body text, refs text)
returns void language plpgsql immutable set search_path='' as $$
declare item jsonb; nodes jsonb; tally integer:=0; ref text; ref_url text;
begin
 if body is null or refs is null or octet_length(body)+octet_length(refs)>180000
 or char_length(body)>120000 or char_length(refs)>20000 or btrim(body)=''
 or body ~ '[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]' or refs ~ '[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]' then
  raise exception 'Invalid article text or size' using errcode='22023';
 end if;
 if left(body,14)<>E'DD-ARTICLE-V1\n' then return; end if;
 if refs<>'' then
  if cardinality(string_to_array(refs,E'\n'))>100 then raise exception 'Too many references' using errcode='22023'; end if;
  foreach ref in array string_to_array(refs,E'\n') loop
   ref_url:=substring(ref from ' \| (https://[^[:space:]]+)$');
   if ref_url is null or ref_url !~* '^https://([a-z0-9-]+\.)+[a-z]{2,63}([/?#][!-~]*)?$'
     or strpos(ref_url,chr(92))>0 or ref_url ~* '^https://[^/?#]*\.(local|internal|localhost|test|invalid|onion)([/?#]|$)' or char_length(ref_url)>2048 then
    raise exception 'Unsupported reference URL' using errcode='22023';
   end if;
  end loop;
 end if;
 nodes:=substring(body from 15)::jsonb;
 if jsonb_typeof(nodes) is distinct from 'array' or jsonb_array_length(nodes)=0 then raise exception 'Invalid article' using errcode='22023'; end if;
 for item in select value from jsonb_array_elements(nodes) loop
  tally:=tally+dd_cr2_private.article_node(item,1);
  if tally>5000 then raise exception 'Article structure is too complex' using errcode='22023'; end if;
 end loop;
 -- Require text (not only empty formatting elements).
 if not exists (select 1 from jsonb_array_elements(nodes) e where jsonb_typeof(e)='string' and btrim(e #>> '{}')<>'') and not jsonb_path_exists(nodes,'lax $.**.children[*] ? (@.type() == "string" && @ like_regex "[^[:space:]]")') then
  raise exception 'Article has no text' using errcode='22023';
 end if;
end $$;
-- Serialize operations per author (including review and whole-chain withdrawal).
create function dd_cr2_private.before_submit()
returns trigger language plpgsql security definer set search_path='' as $$
declare actor uuid:=dd_cr2_private.member(); parent public.dd_cr2_submissions%rowtype;
begin
 if not exists(select 1 from dd_cr2_private.publication_settings where singleton and enabled) then raise exception 'Community publishing is disabled' using errcode='42501'; end if;
 if new.expected_account is distinct from actor or new.author_id<>actor or new.status<>'pending' then raise exception 'Invalid submission identity or status' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text,93271));
 if (select count(*) from public.dd_cr2_submissions where author_id=actor and created_at>now()-interval '24 hours')>=5 then
  raise exception 'Daily submission limit reached';
 end if;
 if new.revision_of is not null then
  select * into parent from public.dd_cr2_submissions where id=new.revision_of and author_id=actor and status='published';
  if not found then raise exception 'Revision requires your own published version' using errcode='42501'; end if;
  new.version_no:=parent.version_no+1;
 else new.version_no:=1;
 end if;
 -- All submitted content is validated before the server changes publication status.
 perform dd_cr2_private.scan_article(new.body_text,new.references_text);
 -- Explicit text-only submissions become public after the consent and validation constraints pass.
 new.author_label:=dd_cr2_private.public_label();
 new.status:='published';
 return new;
end $$;
create trigger dd_cr2_check_submission before insert on public.dd_cr2_submissions for each row execute function dd_cr2_private.before_submit();
drop policy dd_cr2_submit on public.dd_cr2_submissions;
create policy dd_cr2_submit on public.dd_cr2_submissions for insert to authenticated
 with check(author_id=(select auth.uid()) and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false' and status='published');
-- One flag per genuine signed-in member per review round. No self-flags.
-- Per-reporter and per-author transaction locks prevent threshold races and repeat spam.
create function dd_cr2_private.flag(p_id uuid,p_reason text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=dd_cr2_private.member(); item public.dd_cr2_submissions%rowtype; tally integer; added integer;
begin
 if p_reason is null or char_length(btrim(p_reason)) not between 1 and 1000 then raise exception 'Flag reason required'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text,93272));
 select * into item from public.dd_cr2_submissions where id=p_id;
 if not found or item.author_id=actor then raise exception 'Cannot flag this research' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(item.author_id::text,93271));
 select * into item from public.dd_cr2_submissions where id=p_id for update;
 if item.status<>'published' then raise exception 'Research is not publicly available' using errcode='42501'; end if;
 if exists(select 1 from dd_cr2_private.flags f where f.report_id=p_id and f.flag_round=item.flag_round and f.reporter=actor) then
  return jsonb_build_object('accepted',false,'hidden',false);
 end if;
 if (select count(*) from dd_cr2_private.flags where reporter=actor and created_at>now()-interval '24 hours')>=10 then raise exception 'Daily flag limit reached'; end if;
 insert into dd_cr2_private.flags(report_id,flag_round,reporter,reason) values(p_id,item.flag_round,actor,btrim(p_reason)) on conflict do nothing;
 get diagnostics added=row_count;
 select count(*)::integer into tally from dd_cr2_private.flags where report_id=p_id and flag_round=item.flag_round;
 if tally>=5 then
  update public.dd_cr2_submissions set status='flagged' where id=p_id;
  insert into dd_cr2_private.audit(actor,report_id,action,reason) values(actor,p_id,'auto_hide','Five distinct member flags');
 end if;
 return jsonb_build_object('accepted',added=1,'hidden',tally>=5);
end $$;
-- Emergency hold is independent of the member-report threshold. It targets one
-- immutable published version; the owner must provide the exact round, account
-- and a reason. The same author/row locks serialize flags, review and withdrawal.
create function dd_cr2_private.emergency_target(p_id uuid,p_expected_account uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=dd_cr2_private.owner();
begin
 if p_expected_account is distinct from actor then raise exception 'Account confirmation required' using errcode='42501'; end if;
 return (select jsonb_build_object('id',p.id,'title',p.title,'author_label',p.author_label,'abstract',p.abstract,'category',p.category,
  'version_no',p.version_no,'review_round',p.flag_round,'created_at',p.created_at)
  from public.dd_cr2_submissions p where p.id=p_id and p.status='published' and p.author_id<>actor);
end $$;
create function dd_cr2_private.emergency_hide(p_id uuid,p_expected_account uuid,p_expected_round integer,p_reason text)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=dd_cr2_private.owner(); item public.dd_cr2_submissions%rowtype;
begin
 if p_expected_account is distinct from actor then raise exception 'Account confirmation required' using errcode='42501'; end if;
 if p_reason is null or char_length(btrim(p_reason)) not between 8 and 1000 then raise exception 'Emergency reason required' using errcode='22023'; end if;
 select * into item from public.dd_cr2_submissions where id=p_id;
 if not found or item.author_id=actor then raise exception 'Cannot hold this submission' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(item.author_id::text,93271));
 select * into item from public.dd_cr2_submissions where id=p_id for update;
 -- Recheck the allowlist after waiting on the author lock.
 perform dd_cr2_private.owner();
 if item.status<>'published' then raise exception 'Research is not publicly available' using errcode='42501'; end if;
 if p_expected_round is null or p_expected_round<1 or item.flag_round<>p_expected_round then raise exception 'Review round changed' using errcode='22023'; end if;
 update public.dd_cr2_submissions set status='flagged',reviewed_at=now() where id=p_id;
 insert into dd_cr2_private.audit(actor,report_id,action,review_round,reason) values(actor,p_id,'emergency_hide',item.flag_round,btrim(p_reason));
 return true;
end $$;
-- Exact comment review; no commenter account ID or private notebook content is projected.
create function dd_cr2_private.comment_target(p_id uuid,p_expected_account uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=dd_cr2_private.owner();
begin
 if p_expected_account is distinct from actor then raise exception 'Account confirmation required' using errcode='42501'; end if;
 return (select jsonb_build_object('id',c.id,'report_id',c.report_id,'title',p.title,'author_label',c.author_label,
  'body_text',c.body_text,'created_at',c.created_at)
  from public.dd_cr2_comments c join public.dd_cr2_submissions p on p.id=c.report_id
  where c.id=p_id and c.status='visible');
end $$;
create function dd_cr2_private.comment_remove(p_id uuid,p_report_id uuid,p_expected_account uuid,p_reason text)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=dd_cr2_private.owner(); item public.dd_cr2_comments%rowtype;
begin
 if p_expected_account is distinct from actor then raise exception 'Account confirmation required' using errcode='42501'; end if;
 if p_reason is null or char_length(btrim(p_reason)) not between 8 and 1000 then raise exception 'Comment moderation reason required' using errcode='22023'; end if;
 select * into item from public.dd_cr2_comments where id=p_id and report_id=p_report_id for update;
 perform dd_cr2_private.owner();
 if item.id is null or item.status<>'visible' then raise exception 'Comment is not available' using errcode='42501'; end if;
 update public.dd_cr2_comments set status='removed',removed_at=clock_timestamp() where id=item.id;
 insert into dd_cr2_private.audit(actor,report_id,comment_id,action,reason) values(actor,item.report_id,item.id,'comment_remove',btrim(p_reason));
 return true;
end $$;
create function dd_cr2_private.review(p_id uuid,p_action text,p_reason text,p_expected_round integer)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=dd_cr2_private.owner(); item public.dd_cr2_submissions%rowtype; next_state text;
begin
 if p_action not in ('restore','reject') or p_action is null or p_reason is null or char_length(btrim(p_reason)) not between 1 and 1000 then raise exception 'Review action and reason required'; end if;
 select * into item from public.dd_cr2_submissions where id=p_id;
 if not found or item.author_id=actor then raise exception 'Cannot review this submission' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(item.author_id::text,93271));
 select * into item from public.dd_cr2_submissions where id=p_id for update;
 if item.status<>'flagged' then raise exception 'Submission is not pending flag review'; end if;
 -- Check the exact round while holding the same author lock and row lock as
 -- restoration/rejection. A stale decision cannot affect a newly flagged round.
 if p_expected_round is null or p_expected_round<1 or item.flag_round<>p_expected_round then
  raise exception 'Review round changed' using errcode='22023';
 end if;
 next_state:=case when p_action='restore' then 'published' else 'rejected' end;
 -- Restoring starts a fresh review round; old flags are retained for audit, not counted twice.
 update public.dd_cr2_submissions set status=next_state,reviewed_at=now(),flag_round=flag_round+case when p_action='restore' then 1 else 0 end where id=p_id;
 insert into dd_cr2_private.audit(actor,report_id,action,reason) values(actor,p_id,p_action,btrim(p_reason));
 return true;
end $$;
create function dd_cr2_private.withdraw(p_id uuid,p_reason text)
returns integer language plpgsql security definer set search_path='' as $$
declare actor uuid:=dd_cr2_private.member(); item public.dd_cr2_submissions%rowtype; root_id uuid; changed integer;
begin
 if p_reason is null or char_length(btrim(p_reason)) not between 1 and 1000 then raise exception 'Withdrawal reason required'; end if;
 select * into item from public.dd_cr2_submissions where id=p_id;
 if not found or (item.author_id<>actor and not exists(select 1 from public.dd_forum_owner_admins where user_id=actor)) then raise exception 'Withdrawal access required' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(item.author_id::text,93271));
 with recursive ancestors as (
  select id,revision_of from public.dd_cr2_submissions where id=p_id
  union all select p.id,p.revision_of from public.dd_cr2_submissions p join ancestors a on p.id=a.revision_of
 ) select id into root_id from ancestors where revision_of is null;
 with recursive chain as (
  select id from public.dd_cr2_submissions where id=root_id
  union all select p.id from public.dd_cr2_submissions p join chain c on p.revision_of=c.id
 ) update public.dd_cr2_submissions set status='withdrawn',reviewed_at=now()
 where id in(select id from chain) and status in ('pending','published','flagged');
 get diagnostics changed=row_count;
 if changed>0 then insert into dd_cr2_private.audit(actor,report_id,action,reason) values(actor,root_id,'withdraw_chain',btrim(p_reason)); end if;
 return changed;
end $$;
create function dd_cr2_private.queue()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform dd_cr2_private.owner();
 return (select coalesce(jsonb_agg(to_jsonb(s) order by s.emergency_reason is null,s.created_at,s.id),'[]'::jsonb) from
 (select p.id,p.author_label,p.title,p.abstract,p.category,p.body_text,p.references_text,p.version_no,p.revision_of,p.created_at,p.flag_round as review_round,
 (select count(*) from dd_cr2_private.flags f where f.report_id=p.id and f.flag_round=p.flag_round) as flag_count,
 (select coalesce(jsonb_agg(f.reason order by f.created_at),'[]'::jsonb) from dd_cr2_private.flags f where f.report_id=p.id and f.flag_round=p.flag_round) as flag_reasons,
 (select a.reason from dd_cr2_private.audit a where a.report_id=p.id and a.review_round=p.flag_round and a.action='emergency_hide') as emergency_reason
 from public.dd_cr2_submissions p where p.status='flagged' order by (select a.reason from dd_cr2_private.audit a where a.report_id=p.id and a.review_round=p.flag_round and a.action='emergency_hide') is null,p.created_at,p.id limit 30) s);
end $$;
-- Read-only receipt lookup for initial text-only submissions. This private helper
-- is not a public API endpoint and must never return tokens, account IDs or text.
-- Match the same exact reviewed payload, not merely the existence of a request.
create function dd_cr2_private.lookup_receipt(p_token uuid,p_expected_account uuid,p_reviewed jsonb)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=dd_cr2_private.member();
begin
 if p_expected_account is distinct from actor then
  raise exception 'Account confirmation required' using errcode='42501';
 end if;
 return (select pg_catalog.jsonb_build_object('id',s.id,'status',s.status,'version_no',s.version_no)
 from public.dd_cr2_submissions s
 where s.request_token=p_token and s.author_id=actor and s.expected_account=actor
 and s.revision_of is null
 and p_reviewed=pg_catalog.jsonb_build_object(
  'title',s.title,'abstract',s.abstract,'category',s.category,
  'body_text',s.body_text,'references_text',s.references_text,'consent',s.consent));
end $$;
-- Only invoker wrappers are exposed via the public API. Underlying private helpers
-- independently check authenticated identity and authorization; no default public EXECUTE.
create function public.dd_cr2_flag(p_id uuid,p_reason text)
returns jsonb language sql security invoker set search_path='' as $$select dd_cr2_private.flag(p_id,p_reason)$$;
create function public.dd_cr2_review(p_id uuid,p_action text,p_reason text,p_expected_round integer)
returns boolean language sql security invoker set search_path='' as $$select dd_cr2_private.review(p_id,p_action,p_reason,p_expected_round)$$;
create function public.dd_cr2_withdraw(p_id uuid,p_reason text)
returns integer language sql security invoker set search_path='' as $$select dd_cr2_private.withdraw(p_id,p_reason)$$;
create function public.dd_cr2_emergency_target(p_id uuid,p_expected_account uuid)
returns jsonb language sql stable security invoker set search_path='' as $$select dd_cr2_private.emergency_target(p_id,p_expected_account)$$;
create function public.dd_cr2_emergency_hide(p_id uuid,p_expected_account uuid,p_expected_round integer,p_reason text)
returns boolean language sql security invoker set search_path='' as $$select dd_cr2_private.emergency_hide(p_id,p_expected_account,p_expected_round,p_reason)$$;
create function public.dd_cr2_comment_target(p_id uuid,p_expected_account uuid)
returns jsonb language sql stable security invoker set search_path='' as $$select dd_cr2_private.comment_target(p_id,p_expected_account)$$;
create function public.dd_cr2_comment_remove(p_id uuid,p_report_id uuid,p_expected_account uuid,p_reason text)
returns boolean language sql security invoker set search_path='' as $$select dd_cr2_private.comment_remove(p_id,p_report_id,p_expected_account,p_reason)$$;
create function public.dd_cr2_moderation_queue()
returns jsonb language sql stable security invoker set search_path='' as $$select dd_cr2_private.queue()$$;
-- Author-only metadata projection. Public reads intentionally do not expose
-- author_id, so they cannot be used to determine ownership. This read-only
-- helper checks the current non-anonymous actor and never returns identities,
-- private tokens, reports from another account, or hidden text.
create function dd_cr2_private.my_publications(p_expected_account uuid,p_before_created timestamptz,p_before_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=dd_cr2_private.member();
begin
 if p_expected_account is distinct from actor then raise exception 'Account confirmation required' using errcode='42501'; end if;
 if (p_before_created is null)<>(p_before_id is null) then raise exception 'Invalid publication cursor' using errcode='22023'; end if;
 return (select coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(s) order by s.created_at desc,s.id desc),'[]'::jsonb) from
  (select p.id,p.title,p.author_label,p.category,p.status,p.version_no,p.revision_of,p.created_at,
   exists(select 1 from public.dd_cr2_submissions child where child.author_id=actor and child.revision_of=p.id and child.status in ('pending','published','flagged')) as has_active_successor
   from public.dd_cr2_submissions p where p.author_id=actor
   and (p_before_created is null or (p.created_at,p.id)<(p_before_created,p_before_id))
   order by p.created_at desc,p.id desc limit 21) s);
end $$;
create function public.dd_cr2_my_publications(p_expected_account uuid,p_before_created timestamptz,p_before_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$select dd_cr2_private.my_publications(p_expected_account,p_before_created,p_before_id)$$;
revoke all on all functions in schema dd_cr2_private from public,anon,authenticated;
-- Receipt check is available only to signed-in SQL test roles; no public wrapper.
grant execute on function dd_cr2_private.lookup_receipt(uuid,uuid,jsonb) to authenticated;
grant execute on function dd_cr2_private.flag(uuid,text),dd_cr2_private.review(uuid,text,text,integer),dd_cr2_private.withdraw(uuid,text),dd_cr2_private.queue() to authenticated;
revoke all on function public.dd_cr2_flag(uuid,text),public.dd_cr2_review(uuid,text,text,integer),public.dd_cr2_withdraw(uuid,text),public.dd_cr2_moderation_queue() from public,anon,authenticated;
grant execute on function public.dd_cr2_flag(uuid,text),public.dd_cr2_review(uuid,text,text,integer),public.dd_cr2_withdraw(uuid,text),public.dd_cr2_moderation_queue() to authenticated;

-- Explicit RPC grants; no public/anonymous execution and no direct audit writes.
grant execute on function dd_cr2_private.emergency_target(uuid,uuid),dd_cr2_private.emergency_hide(uuid,uuid,integer,text) to authenticated;
revoke all on function public.dd_cr2_emergency_target(uuid,uuid),public.dd_cr2_emergency_hide(uuid,uuid,integer,text) from public,anon,authenticated;
grant execute on function public.dd_cr2_emergency_target(uuid,uuid),public.dd_cr2_emergency_hide(uuid,uuid,integer,text) to authenticated;

grant execute on function dd_cr2_private.comment_target(uuid,uuid),dd_cr2_private.comment_remove(uuid,uuid,uuid,text) to authenticated;
revoke all on function public.dd_cr2_comment_target(uuid,uuid),public.dd_cr2_comment_remove(uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.dd_cr2_comment_target(uuid,uuid),public.dd_cr2_comment_remove(uuid,uuid,uuid,text) to authenticated;

grant execute on function dd_cr2_private.my_publications(uuid,timestamptz,uuid) to authenticated;
revoke all on function public.dd_cr2_my_publications(uuid,timestamptz,uuid) from public,anon,authenticated;
grant execute on function public.dd_cr2_my_publications(uuid,timestamptz,uuid) to authenticated;

-- Remaining gates: username snapshot consent/privacy lifecycle, retention and operational policy,
-- profile verification/anti-brigading, pagination, UI wiring and genuine account tests.
-- Do not expose this draft on a live project until those gates pass.
commit;

-- Member safety: private account-scoped block list and separate owner report queue.
-- Neither changes the five-distinct-member publication flag rule.
create table dd_cr2_private.member_blocks (
 id uuid primary key default gen_random_uuid(),
 blocker uuid not null,
 blocked uuid not null,
 label text not null check(char_length(label) between 1 and 80),
 created_at timestamptz not null default clock_timestamp(),
 unique(blocker,blocked), check(blocker<>blocked)
);
create index dd_cr2_blocks_reverse on dd_cr2_private.member_blocks(blocked,blocker);
alter table dd_cr2_private.member_blocks enable row level security;
revoke all on dd_cr2_private.member_blocks from public,anon,authenticated;
create table dd_cr2_private.safety_reports (
 id uuid primary key default gen_random_uuid(),
 reporter uuid not null, subject_member uuid not null,
 kind text not null check(kind in ('article_author','comment','comment_author')),
 target_id uuid not null,
 report_id uuid not null references public.dd_cr2_submissions(id),
 label text not null,
 reason text not null check(char_length(btrim(reason)) between 1 and 1000),
 created_at timestamptz not null default clock_timestamp(),
 resolved_at timestamptz, resolved_by uuid,
 resolution text check(resolution is null or char_length(btrim(resolution)) between 8 and 1000)
);
create index dd_cr2_safety_reporter_time on dd_cr2_private.safety_reports(reporter,created_at);
create unique index dd_cr2_safety_open_unique on dd_cr2_private.safety_reports(reporter,kind,target_id) where resolved_at is null;
create index dd_cr2_safety_open_time on dd_cr2_private.safety_reports(created_at,id) where resolved_at is null;
alter table dd_cr2_private.safety_reports enable row level security;
revoke all on dd_cr2_private.safety_reports from public,anon,authenticated;
create function dd_cr2_private.block_visible(p_author uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select not exists(select 1 from dd_cr2_private.member_blocks b
 where (b.blocker=(select auth.uid()) and b.blocked=p_author)
 or (b.blocked=(select auth.uid()) and b.blocker=p_author))
$$;
revoke all on function dd_cr2_private.block_visible(uuid) from public,anon,authenticated;
grant execute on function dd_cr2_private.block_visible(uuid) to authenticated;
-- Public guest access still works; authenticated views suppress content in both directions.
drop policy dd_cr2_public_read on public.dd_cr2_submissions;
create policy dd_cr2_public_guest on public.dd_cr2_submissions for select to anon using(status='published');
create policy dd_cr2_public_member on public.dd_cr2_submissions for select to authenticated using(status='published' and dd_cr2_private.block_visible(author_id));
drop policy dd_cr2_comment_read on public.dd_cr2_comments;
create policy dd_cr2_comment_guest on public.dd_cr2_comments for select to anon
 using(status='visible' and exists(select 1 from public.dd_cr2_submissions s where s.id=report_id and s.status='published'));
create policy dd_cr2_comment_member on public.dd_cr2_comments for select to authenticated
 using(status='visible' and dd_cr2_private.block_visible(member_id) and exists(select 1 from public.dd_cr2_submissions s where s.id=report_id and s.status='published'));
-- Resolve only a visible published article or comment. No API returns the account UUID.
create function dd_cr2_private.safety_target(p_kind text,p_id uuid)
returns table(subject_member uuid,report_id uuid,label text) language sql stable security definer set search_path='' as $$
 select p.author_id,p.id,p.author_label from public.dd_cr2_submissions p
 where p_kind='article_author' and p.id=p_id and p.status='published' and dd_cr2_private.block_visible(p.author_id)
 union all
 select c.member_id,c.report_id,c.author_label from public.dd_cr2_comments c join public.dd_cr2_submissions p on p.id=c.report_id
 where p_kind in ('comment','comment_author') and c.id=p_id and c.status='visible' and p.status='published'
 and dd_cr2_private.block_visible(c.member_id) and dd_cr2_private.block_visible(p.author_id)
$$;
revoke all on function dd_cr2_private.safety_target(text,uuid) from public,anon,authenticated;
create function dd_cr2_private.block_member(p_kind text,p_id uuid,p_expected_account uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=dd_cr2_private.member(); target record;
begin
 if actor is distinct from p_expected_account or p_kind not in ('article_author','comment_author') then raise exception 'Block access required' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text,93275));
 select * into target from dd_cr2_private.safety_target(p_kind,p_id);
 if not found or target.subject_member=actor then raise exception 'Member unavailable' using errcode='42501'; end if;
 if (select count(*) from dd_cr2_private.member_blocks where blocker=actor)>=200 then raise exception 'Block limit reached' using errcode='PT429'; end if;
 insert into dd_cr2_private.member_blocks(blocker,blocked,label) values(actor,target.subject_member,target.label) on conflict do nothing;
 return true;
end $$;
create function dd_cr2_private.my_blocks(p_expected_account uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=dd_cr2_private.member();
begin
 if actor is distinct from p_expected_account then raise exception 'Block access required' using errcode='42501'; end if;
 return (select coalesce(jsonb_agg(to_jsonb(b) order by b.created_at desc,b.id),'[]'::jsonb) from
 (select id,label,created_at from dd_cr2_private.member_blocks where blocker=actor order by created_at desc,id limit 200) b);
end $$;
create function dd_cr2_private.unblock(p_id uuid,p_expected_account uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=dd_cr2_private.member(); changed integer;
begin
 if actor is distinct from p_expected_account then raise exception 'Block access required' using errcode='42501'; end if;
 delete from dd_cr2_private.member_blocks where id=p_id and blocker=actor;
 get diagnostics changed=row_count;
 return changed=1;
end $$;
create function dd_cr2_private.report_safety(p_kind text,p_id uuid,p_reason text,p_expected_account uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=dd_cr2_private.member(); target record; changed integer;
begin
 if actor is distinct from p_expected_account or p_kind not in ('article_author','comment','comment_author') then raise exception 'Report access required' using errcode='42501'; end if;
 if p_reason is null or char_length(btrim(p_reason)) not between 1 and 1000 then raise exception 'Reason required' using errcode='22023'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text,93276));
 select * into target from dd_cr2_private.safety_target(p_kind,p_id);
 if not found or target.subject_member=actor then raise exception 'Target unavailable' using errcode='42501'; end if;
 if exists(select 1 from dd_cr2_private.safety_reports where reporter=actor and kind=p_kind and target_id=p_id and resolved_at is null) then return false; end if;
 if (select count(*) from dd_cr2_private.safety_reports where reporter=actor and created_at>now()-interval '24 hours')>=10 then raise exception 'Daily report limit reached' using errcode='PT429'; end if;
 insert into dd_cr2_private.safety_reports(reporter,subject_member,kind,target_id,report_id,label,reason) values(actor,target.subject_member,p_kind,p_id,target.report_id,target.label,btrim(p_reason));
 get diagnostics changed=row_count;
 return changed=1;
end $$;
create function dd_cr2_private.safety_queue(p_expected_account uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=dd_cr2_private.owner();
begin
 if actor is distinct from p_expected_account then raise exception 'Owner access required' using errcode='42501'; end if;
 return (select coalesce(jsonb_agg(to_jsonb(s) order by s.created_at,s.id),'[]'::jsonb) from
 (select id,kind,target_id,report_id,label,reason,created_at from dd_cr2_private.safety_reports where resolved_at is null order by created_at,id limit 30) s);
end $$;
create function dd_cr2_private.close_safety_report(p_id uuid,p_reason text,p_expected_account uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare actor uuid:=dd_cr2_private.owner(); changed integer;
begin
 if actor is distinct from p_expected_account then raise exception 'Owner access required' using errcode='42501'; end if;
 if p_reason is null or char_length(btrim(p_reason)) not between 8 and 1000 then raise exception 'Review decision required' using errcode='22023'; end if;
 update dd_cr2_private.safety_reports set resolved_at=clock_timestamp(),resolved_by=actor,resolution=btrim(p_reason) where id=p_id and resolved_at is null;
 get diagnostics changed=row_count;return changed=1;
end $$;
create function public.dd_cr2_block_member(p_kind text,p_id uuid,p_expected_account uuid)
returns boolean language sql security invoker set search_path='' as $$select dd_cr2_private.block_member(p_kind,p_id,p_expected_account)$$;
create function public.dd_cr2_my_blocks(p_expected_account uuid)
returns jsonb language sql stable security invoker set search_path='' as $$select dd_cr2_private.my_blocks(p_expected_account)$$;
create function public.dd_cr2_unblock(p_id uuid,p_expected_account uuid)
returns boolean language sql security invoker set search_path='' as $$select dd_cr2_private.unblock(p_id,p_expected_account)$$;
create function public.dd_cr2_report_safety(p_kind text,p_id uuid,p_reason text,p_expected_account uuid)
returns boolean language sql security invoker set search_path='' as $$select dd_cr2_private.report_safety(p_kind,p_id,p_reason,p_expected_account)$$;
create function public.dd_cr2_safety_queue(p_expected_account uuid)
returns jsonb language sql stable security invoker set search_path='' as $$select dd_cr2_private.safety_queue(p_expected_account)$$;
create function public.dd_cr2_close_safety_report(p_id uuid,p_reason text,p_expected_account uuid)
returns boolean language sql security invoker set search_path='' as $$select dd_cr2_private.close_safety_report(p_id,p_reason,p_expected_account)$$;
revoke all on function dd_cr2_private.block_member(text,uuid,uuid),dd_cr2_private.my_blocks(uuid),dd_cr2_private.unblock(uuid,uuid),dd_cr2_private.report_safety(text,uuid,text,uuid),dd_cr2_private.safety_queue(uuid),dd_cr2_private.close_safety_report(uuid,text,uuid) from public,anon,authenticated;
grant execute on function dd_cr2_private.block_member(text,uuid,uuid),dd_cr2_private.my_blocks(uuid),dd_cr2_private.unblock(uuid,uuid),dd_cr2_private.report_safety(text,uuid,text,uuid),dd_cr2_private.safety_queue(uuid),dd_cr2_private.close_safety_report(uuid,text,uuid) to authenticated;
revoke all on function public.dd_cr2_block_member(text,uuid,uuid),public.dd_cr2_my_blocks(uuid),public.dd_cr2_unblock(uuid,uuid),public.dd_cr2_report_safety(text,uuid,text,uuid),public.dd_cr2_safety_queue(uuid),public.dd_cr2_close_safety_report(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.dd_cr2_block_member(text,uuid,uuid),public.dd_cr2_my_blocks(uuid),public.dd_cr2_unblock(uuid,uuid),public.dd_cr2_report_safety(text,uuid,text,uuid),public.dd_cr2_safety_queue(uuid),public.dd_cr2_close_safety_report(uuid,text,uuid) to authenticated;
