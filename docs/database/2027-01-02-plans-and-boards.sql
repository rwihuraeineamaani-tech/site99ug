-- SITE 99 DATABASE UPDATE: vision boards and content plans, with versions. 2 January 2027
-- Paste all of this into Lovable: More, Cloud, SQL editor. Then press Run once. Safe to run again.
-- It only adds things. No client, post, shoot day or file you already have is changed.

-- 1. Clients you are planning for but have not signed yet.
alter table public.residents add column if not exists prospect boolean not null default false;
create or replace function public.resident_prospect_guard() returns trigger language plpgsql set search_path to 'public' as $f$
begin
  if new.prospect and tg_op = 'UPDATE' and old.prospect then
    -- A running contract, or onboarding being started, means they signed.
    if new.lifecycle_status in ('active','renewal_due') or (new.onboarding_status = 'in_progress' and old.onboarding_status is distinct from 'in_progress') then new.prospect := false; end if;
  end if;
  if new.prospect then new.status := 'Not signed yet'; new.lifecycle_status := 'prospect'; new.visible := false;
  elsif tg_op = 'UPDATE' and old.prospect and new.lifecycle_status = 'prospect' then new.status := 'Onboarding'; new.lifecycle_status := 'onboarding'; end if;
  return new;
end $f$;
drop trigger if exists residents_prospect_guard on public.residents;
create trigger residents_prospect_guard before insert or update on public.residents for each row execute function public.resident_prospect_guard();

-- 2. Plans and boards, and every version of them.
create or replace function public.can_write_plans(_user_id uuid) returns boolean language sql stable security definer set search_path to 'public' as $f$
  select public.has_any_role(_user_id, array['admin','founder','managing_director','creative_director','creative','strategist','communications','designer','sales_head','operations_manager']::public.app_role[])
$f$;
create table if not exists public.content_plans (
  id uuid primary key default gen_random_uuid(),
  resident_id uuid not null references public.residents(id) on delete cascade,
  kind text not null check (kind in ('board','plan')),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  starts_on date not null,
  ends_on date not null,
  parent_id uuid references public.content_plans(id) on delete set null,
  targets jsonb not null default '{}'::jsonb check (jsonb_typeof(targets) = 'object'),
  version int not null default 0,
  status text not null default 'draft' check (status in ('draft','sent','changes','approved')),
  status_note text,
  status_at timestamptz,
  approved_version int,
  approved_at timestamptz,
  archived_at timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on >= starts_on), check (parent_id is distinct from id)
);
create index if not exists content_plans_resident on public.content_plans(resident_id);
create table if not exists public.content_plan_versions (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.content_plans(id) on delete cascade,
  version int not null,
  note text,
  files jsonb not null default '[]'::jsonb check (jsonb_typeof(files) = 'array' and jsonb_array_length(files) <= 20),
  link text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  unique (plan_id, version)
);
alter table public.content_items add column if not exists plan_id uuid references public.content_plans(id) on delete set null;
alter table public.shoot_days add column if not exists plan_id uuid references public.content_plans(id) on delete set null;
create index if not exists content_items_plan on public.content_items(plan_id) where plan_id is not null;
create index if not exists shoot_days_plan on public.shoot_days(plan_id) where plan_id is not null;
drop trigger if exists content_plans_updated on public.content_plans;
create trigger content_plans_updated before update on public.content_plans for each row execute function public.set_updated_at();

-- 3. Who can do what. The team reads; content, strategy, sales, operations and founders write. Versions are never edited or deleted.
alter table public.content_plans enable row level security;
alter table public.content_plan_versions enable row level security;
revoke all on public.content_plans, public.content_plan_versions from anon, authenticated;
grant select on public.content_plans, public.content_plan_versions to authenticated;
grant insert (id, resident_id, kind, title, starts_on, ends_on, parent_id, targets) on public.content_plans to authenticated;
grant update (title, starts_on, ends_on, parent_id, targets, archived_at) on public.content_plans to authenticated;
grant all on public.content_plans, public.content_plan_versions to service_role;
drop policy if exists "Staff read plans" on public.content_plans;
create policy "Staff read plans" on public.content_plans for select to authenticated using (public.is_staff(auth.uid()));
drop policy if exists "Planners add plans" on public.content_plans;
create policy "Planners add plans" on public.content_plans for insert to authenticated with check (public.can_write_plans(auth.uid()));
drop policy if exists "Planners change plans" on public.content_plans;
create policy "Planners change plans" on public.content_plans for update to authenticated using (public.can_write_plans(auth.uid())) with check (public.can_write_plans(auth.uid()));
drop policy if exists "Staff read plan versions" on public.content_plan_versions;
create policy "Staff read plan versions" on public.content_plan_versions for select to authenticated using (public.is_staff(auth.uid()));

-- 4. The moves.
create or replace function public.add_prospect(_name text) returns uuid language plpgsql security definer set search_path to 'public' as $f$
declare n text := btrim(regexp_replace(coalesce(_name,''), '\s+', ' ', 'g')); r uuid; k text;
begin
  if not can_write_plans(auth.uid()) then raise exception 'You cannot add clients to plan for.' using errcode = '42501'; end if;
  if char_length(n) not between 2 and 120 then raise exception 'Type the client''s name.'; end if;
  k := lower(regexp_replace(n, '[^[:alnum:]]+', '', 'g'));
  perform pg_advisory_xact_lock(hashtext('prospect:' || k));
  select id into r from residents where lower(regexp_replace(name, '[^[:alnum:]]+', '', 'g')) = k and archived_at is null order by created_at limit 1;
  if r is null then
    insert into residents(name, territory, since, status, lifecycle_status, onboarding_status, visible, source, prospect)
      values (n, 'Kampala', to_char(now() at time zone 'Africa/Kampala', 'YYYY'), 'Not signed yet', 'prospect', 'not_started', false, 'plan', true) returning id into r;
    insert into activity_log(actor_id, actor_kind, area, action, summary, entity_type, entity_id) values (auth.uid(), 'staff', 'Content', 'prospect_added', 'Started planning for ' || n, 'resident', r);
  end if;
  -- The open deal with the same name now points here, so winning it does not make a second client.
  update sales_opportunities set resident_id = r where resident_id is null and status = 'open' and lower(regexp_replace(organisation_name, '[^[:alnum:]]+', '', 'g')) = k;
  return r;
end $f$;

create or replace function public.link_deal_to_prospect() returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin
  if new.resident_id is null then
    select id into new.resident_id from residents where prospect and archived_at is null and lower(regexp_replace(name, '[^[:alnum:]]+', '', 'g')) = lower(regexp_replace(new.organisation_name, '[^[:alnum:]]+', '', 'g')) limit 1;
  end if;
  return new;
end $f$;
drop trigger if exists sales_opportunity_prospect on public.sales_opportunities;
create trigger sales_opportunity_prospect before insert on public.sales_opportunities for each row execute function public.link_deal_to_prospect();

create or replace function public.client_signed(_id uuid) returns void language plpgsql security definer set search_path to 'public' as $f$
begin
  if not can_run_onboarding(auth.uid()) then raise exception 'Only a founder, the managing director, operations, communications or client relations can do this.' using errcode = '42501'; end if;
  update residents set prospect = false, status = 'Onboarding', lifecycle_status = 'onboarding', onboarding_status = 'in_progress', onboarding_started_at = coalesce(onboarding_started_at, now()) where id = _id and prospect;
  if not found then raise exception 'This client is already signed.'; end if;
  perform start_resident_onboarding(_id, false);
end $f$;

create or replace function public.add_plan_version(_plan uuid, _note text, _files jsonb, _link text default null) returns int language plpgsql security definer set search_path to 'public' as $f$
declare p content_plans; f jsonb;
begin
  if not can_write_plans(auth.uid()) then raise exception 'You cannot add a version.' using errcode = '42501'; end if;
  select * into p from content_plans where id = _plan for update;
  if not found then raise exception 'That plan was not found.'; end if;
  if jsonb_typeof(coalesce(_files,'[]')) <> 'array' then raise exception 'The files could not be read.'; end if;
  if jsonb_array_length(coalesce(_files,'[]')) = 0 and coalesce(btrim(_link),'') = '' then raise exception 'Add a file or a link.'; end if;
  if coalesce(btrim(_link),'') <> '' and _link !~* '^https?://' then raise exception 'That is not a web link.'; end if;
  for f in select * from jsonb_array_elements(coalesce(_files,'[]')) loop
    if coalesce(f->>'path','') not like _plan::text || '/%' or coalesce(f->>'name','') = '' then raise exception 'A file did not finish uploading. Try again.'; end if;
  end loop;
  insert into content_plan_versions(plan_id, version, note, files, link, created_by) values (_plan, p.version + 1, nullif(btrim(_note),''), coalesce(_files,'[]'), nullif(btrim(_link),''), auth.uid());
  update content_plans set version = p.version + 1, status = 'draft', status_note = null, status_at = null where id = _plan;
  insert into activity_log(actor_id, actor_kind, area, action, summary, entity_type, entity_id) values (auth.uid(), 'staff', 'Content', 'plan_version', 'Added version ' || (p.version + 1) || ' of "' || p.title || '"', 'content_plan', _plan);
  return p.version + 1;
end $f$;

create or replace function public.set_plan_status(_plan uuid, _status text, _note text default null) returns void language plpgsql security definer set search_path to 'public' as $f$
declare p content_plans;
begin
  if not can_write_plans(auth.uid()) then raise exception 'You cannot change this.' using errcode = '42501'; end if;
  if _status not in ('draft','sent','changes','approved') then raise exception 'Unknown answer.'; end if;
  select * into p from content_plans where id = _plan for update;
  if not found then raise exception 'That plan was not found.'; end if;
  if p.version = 0 then raise exception 'Add a version first.'; end if;
  update content_plans set status = _status, status_note = nullif(btrim(_note),''), status_at = now(),
    approved_version = case when _status = 'approved' then p.version when p.approved_version = p.version then null else p.approved_version end,
    approved_at = case when _status = 'approved' then now() when p.approved_version = p.version then null else p.approved_at end where id = _plan;
  insert into activity_log(actor_id, actor_kind, area, action, summary, entity_type, entity_id) values (auth.uid(), 'staff', 'Content', 'plan_' || _status,
    case _status when 'sent' then 'Sent' when 'approved' then 'Client approved' when 'changes' then 'Client asked for changes on' else 'Back to draft:' end || ' version ' || p.version || ' of "' || p.title || '"', 'content_plan', _plan);
end $f$;

create or replace function public.add_plan_shoots(_plan uuid, _days date[]) returns int language plpgsql security definer set search_path to 'public' as $f$
declare p content_plans; d date; n int := 0;
begin
  if not can_write_plans(auth.uid()) then raise exception 'You cannot plan shoot days.' using errcode = '42501'; end if;
  select * into p from content_plans where id = _plan;
  if not found then raise exception 'That plan was not found.'; end if;
  if coalesce(array_length(_days,1),0) not between 1 and 60 then raise exception 'Choose at least one day.'; end if;
  for d in select distinct unnest(_days) order by 1 loop
    if exists (select 1 from shoot_days where resident_id = p.resident_id and shoot_date = d and status <> 'cancelled') then
      update shoot_days set plan_id = _plan where resident_id = p.resident_id and shoot_date = d and status <> 'cancelled' and plan_id is null;
    else
      insert into shoot_days(resident_id, shoot_date, plan_id, created_by) values (p.resident_id, d, _plan, auth.uid()); n := n + 1;
    end if;
  end loop;
  return n;
end $f$;
-- Posts and shoot days that already exist for this client can be counted on a plan.
create or replace function public.join_plan(_plan uuid, _items uuid[], _shoots uuid[] default '{}') returns int language plpgsql security definer set search_path to 'public' as $f$
declare p content_plans; n int; m int;
begin
  if not can_write_plans(auth.uid()) then raise exception 'You cannot change this.' using errcode = '42501'; end if;
  select * into p from content_plans where id = _plan;
  if not found then raise exception 'That plan was not found.'; end if;
  update content_items set plan_id = _plan where id = any(_items) and resident_id = p.resident_id; get diagnostics n = row_count;
  update shoot_days set plan_id = _plan where id = any(_shoots) and resident_id = p.resident_id; get diagnostics m = row_count;
  return n + m;
end $f$;
revoke all on function public.add_prospect(text), public.client_signed(uuid), public.add_plan_version(uuid,text,jsonb,text), public.set_plan_status(uuid,text,text), public.add_plan_shoots(uuid,date[]), public.join_plan(uuid,uuid[],uuid[]) from public, anon;
grant execute on function public.add_prospect(text), public.client_signed(uuid), public.add_plan_version(uuid,text,jsonb,text), public.set_plan_status(uuid,text,text), public.add_plan_shoots(uuid,date[]), public.join_plan(uuid,uuid[],uuid[]) to authenticated;

-- 5. A private place for the files. Nobody can delete one, so old versions always open.
insert into storage.buckets (id, name, public, file_size_limit) values ('plan-files','plan-files', false, 52428800) on conflict (id) do update set public = false, file_size_limit = 52428800;
drop policy if exists "Staff read plan files" on storage.objects;
create policy "Staff read plan files" on storage.objects for select to authenticated using (bucket_id = 'plan-files' and public.is_staff(auth.uid()));
drop policy if exists "Planners add plan files" on storage.objects;
create policy "Planners add plan files" on storage.objects for insert to authenticated with check (bucket_id = 'plan-files' and public.can_write_plans(auth.uid()));
notify pgrst, 'reload schema';

-- The answer you should see: Plans and boards, ready.
select 'Plans and boards' as part, case when to_regclass('public.content_plan_versions') is not null and to_regprocedure('public.add_plan_shoots(uuid,date[])') is not null and to_regprocedure('public.join_plan(uuid,uuid[],uuid[])') is not null
  and exists (select 1 from storage.buckets where id = 'plan-files' and not public) and (select count(*) from information_schema.columns where table_schema = 'public' and column_name = 'plan_id' and table_name in ('content_items','shoot_days')) = 2 then 'ready' else 'MISSING' end as result;
