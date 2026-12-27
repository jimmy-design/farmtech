-- Fresh Farmtech database. No sample customers, loans, or repayments are inserted.
begin;
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete restrict,
  full_name text not null default '',
  role text not null default 'customer' check (role in ('customer','admin')),
  created_at timestamptz not null default now()
);
create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles(id),
  name text not null check (char_length(name) between 1 and 180),
  email text not null default '', phone text not null default '',
  structure text not null default '', sector text not null default '',
  county text not null default '', location text not null default '',
  registration_status text not null default '', time_in_business text not null default '',
  monthly_turnover numeric(16,2) not null default 0 check (monthly_turnover >= 0),
  credit_limit numeric(16,2) not null default 0 check (credit_limit >= 0),
  verified boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.products (
  id text primary key, name text not null unique, description text not null,
  max_amount numeric(16,2) not null check (max_amount >= 1000),
  active boolean not null default true, sort_order integer not null default 0
);
insert into public.products (id,name,description,max_amount,sort_order) values
 ('agri-credit-line','Agri credit line','Flexible capital for your everyday business.',500000,1),
 ('buyer-financing','Buyer financing','Pay suppliers now. Keep your cash flow moving.',1500000,2),
 ('supplier-financing','Supplier financing','Turn unpaid invoices into your next opportunity.',6000000,3),
 ('stockist-financing','Stockist financing','Stock up today with trusted distribution partners.',1500000,4);

create table public.partners (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id),
  name text not null check (char_length(name) between 1 and 180),
  verified boolean not null default false,
  created_at timestamptz not null default now(), unique(business_id,name)
);
create sequence public.application_reference_seq;
create table public.applications (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default ('FT-' || to_char(now(),'YYYY') || '-' || lpad(nextval('public.application_reference_seq')::text,6,'0')),
  business_id uuid not null references public.businesses(id),
  product_id text references public.products(id),
  amount numeric(16,2) not null check (amount >= 1000),
  purpose text not null check (char_length(purpose) between 1 and 2000),
  partner_name text not null default '' check (char_length(partner_name) <= 180),
  term_days integer check (term_days in (30,60,90)),
  details jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_by uuid references public.profiles(id), reviewed_at timestamptz, review_note text,
  created_at timestamptz not null default now()
);
create table public.facilities (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null unique references public.applications(id),
  business_id uuid not null references public.businesses(id),
  principal numeric(16,2) not null check (principal >= 1000),
  outstanding numeric(16,2) not null check (outstanding >= 0 and outstanding <= principal),
  due_date date not null,
  status text not null default 'active' check (status in ('active','repaid')),
  created_at timestamptz not null default now(),
  check ((status='repaid' and outstanding=0) or (status='active' and outstanding>0))
);
create table public.repayments (
  id uuid primary key default gen_random_uuid(),
  facility_id uuid not null references public.facilities(id),
  business_id uuid not null references public.businesses(id),
  amount numeric(16,2) not null check (amount > 0),
  payment_reference text not null unique check (char_length(payment_reference) between 3 and 100),
  status text not null default 'pending' check (status in ('pending','confirmed','rejected')),
  submitted_by uuid not null references public.profiles(id),
  reviewed_by uuid references public.profiles(id), reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id),
  facility_id uuid not null references public.facilities(id),
  repayment_id uuid unique references public.repayments(id),
  kind text not null check (kind in ('facility_opened','repayment')),
  amount numeric(16,2) not null check (amount>0),
  created_at timestamptz not null default now(),
  check ((kind='facility_opened' and repayment_id is null) or (kind='repayment' and repayment_id is not null))
);
create unique index one_facility_opening on public.transactions(facility_id) where kind='facility_opened';
create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  subject text not null check (char_length(subject) between 1 and 180),
  message text not null check (char_length(message) between 1 and 5000),
  status text not null default 'open' check (status in ('open','closed')),
  response text, created_at timestamptz not null default now()
);
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  title text not null, body text not null, read_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id),
  uploaded_by uuid not null references public.profiles(id),
  application_id uuid references public.applications(id),
  name text not null, storage_path text not null unique,
  created_at timestamptz not null default now()
);
create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id),
  action text not null, entity_id uuid not null, details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- PostgreSQL numeric permits NaN; monetary values must be finite.
alter table public.businesses add check (credit_limit <> 'NaN'::numeric and monthly_turnover <> 'NaN'::numeric);
alter table public.products add check (max_amount <> 'NaN'::numeric);
alter table public.applications add check (amount <> 'NaN'::numeric and octet_length(details::text)<=32768);
alter table public.facilities add check (principal <> 'NaN'::numeric and outstanding <> 'NaN'::numeric);
alter table public.repayments add check (amount <> 'NaN'::numeric);
alter table public.transactions add check (amount <> 'NaN'::numeric);

create index on public.applications(business_id,created_at desc);
create index on public.applications(status);
create index on public.facilities(business_id,status);
create index on public.repayments(business_id,status);
create index on public.repayments(facility_id);
create index on public.transactions(business_id,created_at desc);
create index on public.support_tickets(user_id);
create index on public.notifications(user_id,created_at desc);
create index on public.documents(business_id);
create index on public.documents(application_id);

create function private.is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles where id=(select auth.uid()) and role='admin');
$$;
create function private.owns_business(target uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.businesses where id=target and owner_id=(select auth.uid()));
$$;
create function private.new_user() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,full_name) values(new.id,left(coalesce(new.raw_user_meta_data->>'full_name',''),120));
 insert into public.businesses(owner_id,name,email) values(new.id,
   left(coalesce(nullif(trim(new.raw_user_meta_data->>'business_name'),''),'My business'),180),coalesce(new.email,''));
 return new;
end;
$$;
create trigger farmtech_new_user after insert on auth.users for each row execute function private.new_user();

-- Only this migration/SQL editor can assign roles and approve limits. User metadata never supplies a role.
do $$ declare t text; begin
 foreach t in array array['profiles','businesses','products','partners','applications','facilities','repayments','transactions','support_tickets','notifications','documents','audit_events'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon, authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
 end loop;
end $$;
grant select on public.products to anon;
create policy product_catalogue on public.products for select to anon,authenticated using(active or (select private.is_admin()));
create policy profile_read on public.profiles for select to authenticated using(id=(select auth.uid()) or (select private.is_admin()));
create policy business_read on public.businesses for select to authenticated using(owner_id=(select auth.uid()) or (select private.is_admin()));
do $$ declare t text; begin
 foreach t in array array['partners','applications','facilities','repayments','transactions','documents'] loop
  execute format('create policy business_read on public.%I for select to authenticated using (private.owns_business(business_id) or (select private.is_admin()))',t);
 end loop;
end $$;
create policy support_read on public.support_tickets for select to authenticated using(user_id=(select auth.uid()) or (select private.is_admin()));
create policy notification_read on public.notifications for select to authenticated using(user_id=(select auth.uid()));
create policy audit_read on public.audit_events for select to authenticated using((select private.is_admin()));

create function public.save_business(payload jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in to update your business'; end if;
 update public.profiles set full_name=left(coalesce(payload->>'full_name',full_name),120) where id=auth.uid();
 update public.businesses set name=coalesce(nullif(trim(payload->>'name'),''),name),
 email=coalesce(payload->>'email',email), phone=coalesce(payload->>'phone',phone),
 structure=coalesce(payload->>'structure',structure), sector=coalesce(payload->>'sector',sector),
 county=coalesce(payload->>'county',county), location=coalesce(payload->>'location',location),
 registration_status=coalesce(payload->>'registration_status',registration_status),
 time_in_business=coalesce(payload->>'time_in_business',time_in_business),
 monthly_turnover=coalesce((payload->>'monthly_turnover')::numeric,monthly_turnover)
 where owner_id=auth.uid();
end;
$$;
create function public.submit_application(payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare b uuid; result uuid; p public.products; amount_requested numeric;
begin
 select id into b from public.businesses where owner_id=auth.uid();
 if b is null then raise exception 'Sign in before applying'; end if;
 if payload->>'authorized' is distinct from 'true' then raise exception 'Business authorization is required'; end if;
 amount_requested=(payload->>'amount')::numeric;
 if payload->>'product_id' is not null then
  select * into p from public.products where id=payload->>'product_id' and active;
  if p.id is null then raise exception 'Choose an active financing product'; end if;
  if amount_requested>p.max_amount then raise exception 'Amount exceeds this product limit'; end if;
 end if;
 insert into public.applications(business_id,product_id,amount,purpose,partner_name,term_days,details)
 values(b,payload->>'product_id',amount_requested,trim(payload->>'purpose'),coalesce(trim(payload->>'partner_name'),''),
 (payload->>'term_days')::integer,coalesce(payload->'details','{}'::jsonb)) returning id into result;
 if nullif(trim(payload->>'partner_name'),'') is not null then
  insert into public.partners(business_id,name) values(b,trim(payload->>'partner_name')) on conflict do nothing;
 end if;
 insert into public.notifications(user_id,title,body) values(auth.uid(),'Application received','Your financing application is awaiting review.');
 insert into public.audit_events(actor_id,action,entity_id) values(auth.uid(),'application_submitted',result);
 return result;
end;
$$;
create function public.set_business_limit(target uuid, new_limit numeric, is_verified boolean) returns void language plpgsql security definer set search_path='' as $$
declare used numeric;
begin
 if not private.is_admin() then raise exception 'Administrator access required'; end if;
 perform 1 from public.businesses where id=target for update;
 if not found then raise exception 'Business not found'; end if;
 select coalesce(sum(outstanding),0) into used from public.facilities where business_id=target;
 if new_limit is null or new_limit<used or new_limit<0 then raise exception 'Limit cannot be less than outstanding principal'; end if;
 update public.businesses set credit_limit=new_limit,verified=coalesce(is_verified,false) where id=target;
 insert into public.audit_events(actor_id,action,entity_id,details) values(auth.uid(),'business_limit_updated',target,jsonb_build_object('limit',new_limit,'verified',is_verified));
end;
$$;
create function public.review_application(target uuid, approve boolean, selected_product text default null, note text default '', selected_term integer default null) returns void language plpgsql security definer set search_path='' as $$
declare a public.applications; b public.businesses; p public.products; used numeric; f uuid; term integer;
begin
 if not private.is_admin() then raise exception 'Administrator access required'; end if;
 select * into a from public.applications where id=target;
 if a.id is null then raise exception 'Application not found'; end if;
 select * into b from public.businesses where id=a.business_id for update;
 select * into a from public.applications where id=target for update;
 if a.status<>'pending' then raise exception 'Application has already been reviewed'; end if;
 if approve then
  select * into p from public.products where id=coalesce(selected_product,a.product_id) and active;
  if p.id is null then raise exception 'Choose an active product before approving'; end if;
  term=coalesce(selected_term,a.term_days);
  if term is null or term not in (30,60,90) then raise exception 'Choose a repayment term before approving'; end if;
  if not b.verified then raise exception 'Verify the business before approval'; end if;
  select coalesce(sum(outstanding),0) into used from public.facilities where business_id=b.id;
  if a.amount>p.max_amount or a.amount+used>b.credit_limit then raise exception 'Amount exceeds the approved business or product limit'; end if;
  insert into public.facilities(application_id,business_id,principal,outstanding,due_date)
   values(a.id,b.id,a.amount,a.amount,current_date+term) returning id into f;
  insert into public.transactions(business_id,facility_id,kind,amount) values(b.id,f,'facility_opened',a.amount);
 end if;
 update public.applications set status=case when approve then 'approved' else 'rejected' end,
 product_id=case when approve then p.id else product_id end, term_days=case when approve then term else term_days end,
 reviewed_by=auth.uid(),reviewed_at=now(),review_note=left(note,2000) where id=target;
 insert into public.notifications(user_id,title,body) values(b.owner_id,'Application reviewed',case when approve then 'Your facility has been approved. Check your workspace for details.' else 'Your application was declined. Contact support for details.' end);
 insert into public.audit_events(actor_id,action,entity_id,details) values(auth.uid(),'application_reviewed',target,jsonb_build_object('approved',approve,'note',left(note,2000)));
end;
$$;
create function public.submit_repayment(target uuid, payment_amount numeric, reference text) returns uuid language plpgsql security definer set search_path='' as $$
declare f public.facilities; result uuid;
begin
 select * into f from public.facilities where id=target;
 if f.id is null or not private.owns_business(f.business_id) then raise exception 'Facility not found'; end if;
 perform 1 from public.businesses where id=f.business_id for update;
 select * into f from public.facilities where id=target for update;
 if f.status<>'active' or payment_amount is null or payment_amount<=0 or payment_amount>f.outstanding then raise exception 'Enter an amount within the outstanding balance'; end if;
 if payment_amount+(select coalesce(sum(amount),0) from public.repayments where facility_id=target and status='pending')>f.outstanding then raise exception 'Repayments awaiting confirmation already cover this balance'; end if;
 insert into public.repayments(facility_id,business_id,amount,payment_reference,submitted_by)
 values(f.id,f.business_id,payment_amount,upper(trim(reference)),auth.uid()) returning id into result;
 insert into public.audit_events(actor_id,action,entity_id) values(auth.uid(),'repayment_submitted',result);
 return result;
end;
$$;
create function public.review_repayment(target uuid, confirm_payment boolean) returns void language plpgsql security definer set search_path='' as $$
declare r public.repayments; f public.facilities; owner uuid;
begin
 if not private.is_admin() then raise exception 'Administrator access required'; end if;
 select * into r from public.repayments where id=target;
 if r.id is null then raise exception 'Repayment not found'; end if;
 select owner_id into owner from public.businesses where id=r.business_id for update;
 select * into r from public.repayments where id=target for update;
 if r.status<>'pending' then raise exception 'Repayment has already been reviewed'; end if;
 select * into f from public.facilities where id=r.facility_id for update;
 if confirm_payment then
  if r.amount>f.outstanding then raise exception 'Repayment exceeds outstanding balance'; end if;
  update public.facilities set outstanding=outstanding-r.amount,
   status=case when outstanding-r.amount=0 then 'repaid' else 'active' end where id=f.id;
  insert into public.transactions(business_id,facility_id,repayment_id,kind,amount) values(r.business_id,f.id,r.id,'repayment',r.amount);
 end if;
 update public.repayments set status=case when confirm_payment then 'confirmed' else 'rejected' end,reviewed_by=auth.uid(),reviewed_at=now() where id=target;
 insert into public.notifications(user_id,title,body) values(owner,'Repayment reviewed',case when confirm_payment then 'Your repayment has been confirmed and your balance updated.' else 'Your repayment could not be verified. Please contact support.' end);
 insert into public.audit_events(actor_id,action,entity_id,details) values(auth.uid(),'repayment_reviewed',target,jsonb_build_object('confirmed',confirm_payment));
end;
$$;
create function public.create_support_ticket(subject text, message text) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in to contact support'; end if;
 insert into public.support_tickets(user_id,subject,message) values(auth.uid(),trim(subject),trim(message));
end;
$$;
create function public.resolve_support_ticket(target uuid, reply text) returns void language plpgsql security definer set search_path='' as $$
declare owner uuid;
begin
 if not private.is_admin() then raise exception 'Administrator access required'; end if;
 if nullif(trim(reply),'') is null then raise exception 'Enter a response'; end if;
 update public.support_tickets set status='closed',response=left(reply,5000) where id=target returning user_id into owner;
 if owner is null then raise exception 'Support request not found'; end if;
 insert into public.notifications(user_id,title,body) values(owner,'Support response',left(reply,5000));
 insert into public.audit_events(actor_id,action,entity_id) values(auth.uid(),'support_resolved',target);
end;
$$;
create function public.mark_notifications_read() returns void language sql security definer set search_path='' as $$
 update public.notifications set read_at=now() where user_id=auth.uid() and read_at is null;
$$;

-- Private document storage: user UUID is the first path segment. No public URLs.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('business-documents','business-documents',false,10485760,array['application/pdf','image/jpeg','image/png']) on conflict(id) do nothing;
create policy farmtech_document_upload on storage.objects for insert to authenticated with check(
 bucket_id='business-documents' and (storage.foldername(name))[1]=(select auth.uid())::text
);
create policy farmtech_document_read on storage.objects for select to authenticated using(
 bucket_id='business-documents' and ((storage.foldername(name))[1]=(select auth.uid())::text or (select private.is_admin()))
);
create policy farmtech_document_delete on storage.objects for delete to authenticated using(
 bucket_id='business-documents' and (storage.foldername(name))[1]=(select auth.uid())::text
);
grant insert,delete on public.documents to authenticated;
create policy document_insert on public.documents for insert to authenticated with check(
 uploaded_by=(select auth.uid()) and private.owns_business(business_id)
 and split_part(storage_path,'/',1)=(select auth.uid())::text
 and exists(select 1 from storage.objects where bucket_id='business-documents' and name=storage_path)
 and (application_id is null or exists(select 1 from public.applications a where a.id=application_id and a.business_id=documents.business_id))
);
create policy document_delete on public.documents for delete to authenticated using(uploaded_by=(select auth.uid()));

-- Functions are closed by default; only the explicit application API is callable.
revoke all on all functions in schema private from public,anon,authenticated;
grant execute on function private.is_admin(),private.owns_business(uuid) to authenticated;
-- The public product policy short-circuits for active products; anon needs this safe boolean helper too.
grant usage on schema private to anon;
grant execute on function private.is_admin() to anon;
revoke all on function public.save_business(jsonb),public.submit_application(jsonb),
 public.set_business_limit(uuid,numeric,boolean),public.review_application(uuid,boolean,text,text,integer),
 public.submit_repayment(uuid,numeric,text),public.review_repayment(uuid,boolean),
 public.create_support_ticket(text,text),public.resolve_support_ticket(uuid,text),public.mark_notifications_read()
 from public,anon;
grant execute on function public.save_business(jsonb),public.submit_application(jsonb),
 public.set_business_limit(uuid,numeric,boolean),public.review_application(uuid,boolean,text,text,integer),
 public.submit_repayment(uuid,numeric,text),public.review_repayment(uuid,boolean),
 public.create_support_ticket(text,text),public.resolve_support_ticket(uuid,text),public.mark_notifications_read()
 to authenticated;
commit;
