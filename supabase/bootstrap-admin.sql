-- Run once in the Supabase SQL editor AFTER registering and confirming this account.
-- Replace the email below. This script is deliberately not an exposed RPC.
do $$
declare target uuid;
begin
  select id into target from auth.users where lower(email)=lower('REPLACE_WITH_YOUR_ADMIN_EMAIL');
  if target is null then raise exception 'Register and confirm the admin email before running this script'; end if;
  update public.profiles set role='admin' where id=target;
  insert into public.audit_events(action,entity_id,details)
    values('admin_bootstrapped',target,'{"source":"SQL editor"}');
end;
$$;
