create table public.dd_android_tester_applications (
 email text primary key check (email=lower(btrim(email)) and char_length(email) between 6 and 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
 device text not null default '' check (char_length(device)<=80),
 android_version text not null default '' check (char_length(android_version)<=40),
 testing_commitment boolean not null check (testing_commitment),
 contact_consent boolean not null check (contact_consent),
 created_at timestamptz not null default now(),
 status text not null default 'new' check (status in ('new','invited','withdrawn','completed'))
);
alter table public.dd_android_tester_applications enable row level security;
revoke all on public.dd_android_tester_applications from public, anon, authenticated;
grant select, insert, update, delete on public.dd_android_tester_applications to service_role;
create index dd_android_tester_created_at_idx on public.dd_android_tester_applications (created_at);
create function public.dd_android_tester_apply(p_email text,p_device text,p_android text,p_commitment boolean,p_consent boolean)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
 if p_commitment is distinct from true or p_consent is distinct from true then raise exception 'Consent and commitment required'; end if;
 perform pg_catalog.pg_advisory_xact_lock(725489303);
 if (select count(*) from public.dd_android_tester_applications where created_at >= now()-interval '1 day') >= 250 then return false; end if;
 insert into public.dd_android_tester_applications(email,device,android_version,testing_commitment,contact_consent)
 values (lower(btrim(p_email)),coalesce(btrim(p_device),''),coalesce(btrim(p_android),''),p_commitment,p_consent)
 on conflict(email) do nothing;
 return true;
end;
$$;
revoke all on function public.dd_android_tester_apply(text,text,text,boolean,boolean) from public,anon,authenticated;
grant execute on function public.dd_android_tester_apply(text,text,text,boolean,boolean) to service_role;
