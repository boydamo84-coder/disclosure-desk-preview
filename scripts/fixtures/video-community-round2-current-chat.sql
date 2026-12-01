CREATE OR REPLACE FUNCTION public.dd_chat_my_pairs()
 RETURNS TABLE(pair_id uuid, direction text, other_username text, initial_preview text, status text, created_at timestamp with time zone, answered_at timestamp with time zone, contact_unavailable boolean, unread_count integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
 select p.id,
  case when p.inviter_id=auth.uid() then 'sent' else 'received' end,
  case when n.is_public then n.display_name else 'Researcher' end,
  p.initial_preview,p.status,p.created_at,p.answered_at,
  exists(select 1 from public.dd_chat_blocks b where
   (b.blocker_id=p.inviter_id and b.blocked_id=p.invitee_id) or
   (b.blocker_id=p.invitee_id and b.blocked_id=p.inviter_id)),
  (select count(*)::integer from public.dd_chat_messages m
   where m.pair_id=p.id and m.author_id<>auth.uid()
    and (case when p.inviter_id=auth.uid() then p.inviter_read_at else p.invitee_read_at end is null
     or m.created_at>case when p.inviter_id=auth.uid()
       then p.inviter_read_at else p.invitee_read_at end))
 from public.dd_chat_pairs p
 left join public.dd_public_names n on n.user_id=
   (case when p.inviter_id=auth.uid() then p.invitee_id else p.inviter_id end)
 where auth.uid() is not null
  and coalesce((auth.jwt()->>'is_anonymous')::boolean,false)=false
  and (p.inviter_id=auth.uid() or p.invitee_id=auth.uid())
 order by p.created_at desc limit 100
$function$
;
CREATE OR REPLACE FUNCTION public.dd_chat_send_message(p_pair_id uuid, p_body text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare actor uuid:=auth.uid(); p record; new_id uuid;
begin
 if actor is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false)
 then raise exception 'Registered account required';end if;
 if p_pair_id is null or p_body is null or char_length(btrim(p_body)) not between 1 and 2000
 then raise exception 'Message must contain 1–2000 characters';end if;
 select * into p from public.dd_chat_pairs
 where id=p_pair_id and status='accepted'
  and (inviter_id=actor or invitee_id=actor) for share;
 if not found then raise exception 'Accepted chat required';end if;
 if exists(select 1 from public.dd_chat_blocks b
  where (b.blocker_id=p.inviter_id and b.blocked_id=p.invitee_id)
    or (b.blocker_id=p.invitee_id and b.blocked_id=p.inviter_id))
 then raise exception 'Chat unavailable';end if;
 perform pg_advisory_xact_lock(hashtext('dd-chat-message:'||actor::text));
 if (select count(*) from public.dd_chat_messages m
   where m.author_id=actor and m.created_at>now()-interval '10 minutes')>=30
 then raise exception 'Message rate limit reached';end if;
 insert into public.dd_chat_messages(pair_id,author_id,body)
 values(p_pair_id,actor,btrim(p_body)) returning id into new_id;
 return new_id;
end $function$
;

