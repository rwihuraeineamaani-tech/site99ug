-- SITE 99 DATABASE UPDATE, 28 December 2026
-- Paste all of this into Lovable: More, Cloud, SQL editor. Then press Run once.
-- It adds features and corrects rules. It does not delete or rename any of your data.
-- It is safe to run again. If it stops with a red message, copy that message to Claude.

-- ===== PART 1 of 7. Payments can be saved, and are safer =====
-- Why no payment has ever saved: the numbering step used one name for both its own value and a column, so every payment stopped with an error.
create or replace function public.transactions_set_ref() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare _period text := to_char(coalesce(new.paid_at, now()), 'YYMM'); _seq integer;
begin
  insert into public.txn_counters as c (period, n) values (_period, 1) on conflict (period) do update set n = c.n + 1 returning c.n into _seq;
  new.txn_ref := 'TXN-' || _period || '-' || lpad(_seq::text, 4, '0');
  return new;
end $$;

-- Payment safety. Wrong PINs now count, nobody can test another person's PIN, reversed payments reopen their bill on the right account, and only leadership approves supplier bills.
create or replace function public.pin_try(_user_id uuid, _pin text) returns boolean language plpgsql security definer set search_path to 'public' as $$
declare r payment_pins%rowtype;
begin
  select * into r from payment_pins where user_id = _user_id for update;
  if r.user_id is null then raise exception 'No payment PIN set yet. Set one under Settings, Security.' using errcode='42501'; end if;
  if r.locked_until is not null and r.locked_until > now() then raise exception 'Too many wrong tries. Payment release is locked for a few minutes.' using errcode='42501'; end if;
  if _pin is null or r.pin_hash <> extensions.crypt(_pin, r.pin_hash) then
    update payment_pins set failed_count = case when locked_until is not null then 1 else failed_count + 1 end, locked_until = case when locked_until is null and failed_count + 1 >= 3 then now() + interval '15 minutes' end where user_id = _user_id;
    return false;
  end if;
  update payment_pins set failed_count = 0, locked_until = null where user_id = _user_id;
  return true;
end $$;
revoke all on function public.pin_try(uuid,text) from public, anon, authenticated;
create or replace function public.check_payment_pin(_user_id uuid, _pin text) returns boolean language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null or _user_id is distinct from auth.uid() then raise exception 'You can only check your own PIN.' using errcode='42501'; end if;
  return pin_try(_user_id, _pin);
end $$;

-- record_payment answers WRONG_PIN instead of failing, because a failure would undo the count of wrong tries.
do $$ declare d text := pg_get_functiondef('public.record_payment'::regproc); begin
  if d like '%WRONG_PIN%' then return; end if;
  if position('PERFORM public.check_payment_pin(uid, _pin);' in d) = 0 or position('PERFORM public.check_payment_pin(_second_user, _second_pin);' in d) = 0 then raise exception 'record_payment is not the version this was written for'; end if;
  d := replace(d, 'PERFORM public.check_payment_pin(uid, _pin);', 'IF NOT public.pin_try(uid, _pin) THEN RETURN ''WRONG_PIN''; END IF;');
  d := replace(d, 'PERFORM public.check_payment_pin(_second_user, _second_pin);', 'IF NOT public.pin_try(_second_user, _second_pin) THEN RETURN ''WRONG_SECOND_PIN''; END IF;');
  execute d;
  d := pg_get_functiondef('public.reverse_transaction'::regproc);
  if position('category, method, note, paid_by, reverses_txn_id)' in d) = 0 or position('_reason, auth.uid(), t.id)' in d) = 0 then raise exception 'reverse_transaction is not the version this was written for'; end if;
  d := replace(d, 'category, method, note, paid_by, reverses_txn_id)', 'category, method, note, paid_by, reverses_txn_id, wallet_id, invoice_id)');
  d := replace(d, '_reason, auth.uid(), t.id)', '_reason, auth.uid(), t.id, t.wallet_id, t.invoice_id)');
  execute d;
end $$;

-- A bill's paid amount follows its cashbook lines, the way client invoices already do. Lines added, reversed or deleted keep it right.
create or replace function public.recompute_bill_paid(_id uuid) returns void language plpgsql security definer set search_path to 'public' as $$
declare r invoices%rowtype; p bigint; s text;
begin
  select * into r from invoices where id = _id and direction = 'in' and status in ('approved','part_paid','paid');
  if not found then return; end if;
  select least(r.total_ugx, greatest(0, coalesce(sum(case when direction = 'out' then amount_ugx else -amount_ugx end),0))) into p from cashbook_entries where invoice_id = _id;
  s := case when p >= r.total_ugx then 'paid' when p > 0 then 'part_paid' else 'approved' end;
  if p is distinct from r.amount_paid_ugx::bigint or s <> r.status then update invoices set amount_paid_ugx = p, status = s where id = _id; end if;
end $$;
revoke all on function public.recompute_bill_paid(uuid) from public, anon, authenticated;
create or replace function public.cashbook_bill_sync() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if tg_op <> 'INSERT' and old.invoice_id is not null then perform recompute_bill_paid(old.invoice_id); end if;
  if tg_op <> 'DELETE' and new.invoice_id is not null and (tg_op = 'INSERT' or new.invoice_id is distinct from old.invoice_id or new.amount_ugx <> old.amount_ugx or new.direction <> old.direction) then perform recompute_bill_paid(new.invoice_id); end if;
  return null;
end $$;
drop trigger if exists cashbook_bill_sync_trg on public.cashbook_entries;
create trigger cashbook_bill_sync_trg after insert or delete or update of invoice_id, amount_ugx, direction on public.cashbook_entries for each row execute function public.cashbook_bill_sync();

-- When a paid bill is owed again, so is the request, monthly line or talent fee behind it.
create or replace function public.bill_reopened() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if new.direction = 'in' and old.status = 'paid' and new.status in ('approved','part_paid') then
    if new.cash_request_id is not null then update cash_requests set status = 'approved' where id = new.cash_request_id and status = 'paid'; end if;
    if new.payment_run_line_id is not null then update payment_run_lines set status = 'approved' where id = new.payment_run_line_id and status = 'paid'; end if;
    if new.talent_booking_id is not null then update talent_bookings set status = 'done', paid_at = null where id = new.talent_booking_id and status = 'paid'; end if;
  end if;
  return null;
end $$;
drop trigger if exists bill_reopened_trg on public.invoices;
create trigger bill_reopened_trg after update of status on public.invoices for each row execute function public.bill_reopened();

-- Whoever enters a supplier bill does not approve it.
create or replace function public.bill_approval_guard() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null or new.direction <> 'in' or is_md(auth.uid()) then return new; end if;
  if tg_op = 'INSERT' then
    if new.status <> 'draft' and new.cash_request_id is null and new.payment_run_line_id is null and new.talent_booking_id is null then raise exception 'A founder or the managing director approves supplier bills.' using errcode='42501'; end if;
  elsif old.status in ('draft','void') and new.status in ('approved','part_paid','paid') then raise exception 'A founder or the managing director approves supplier bills.' using errcode='42501';
  elsif old.status = 'approved' and new.total_ugx is distinct from old.total_ugx then raise exception 'An approved bill keeps its amount. Cancel it and enter it again.' using errcode='42501'; end if;
  return new;
end $$;
drop trigger if exists bill_approval_guard_trg on public.invoices;
create trigger bill_approval_guard_trg before insert or update of status, total_ugx on public.invoices for each row execute function public.bill_approval_guard();
revoke all on function public.cashbook_bill_sync(), public.bill_reopened(), public.bill_approval_guard() from public, anon, authenticated;

-- ===== PART 2 of 7. Picture uploads, and designs without a shoot day =====
-- Designs, carousels and photos as uploaded files, and a design step without a shoot day.
-- Only adds: one column, picture types in the existing private file store, and updated rules. Nothing is deleted or renamed.

-- The slides after the first one, in order.
ALTER TABLE public.content_videos ADD COLUMN IF NOT EXISTS pages text[];

UPDATE storage.buckets
   SET allowed_mime_types = ARRAY['video/mp4','video/quicktime','video/webm','video/x-m4v','image/jpeg','image/png','image/webp','application/pdf']
 WHERE id = 'content-videos';

-- Every slide must belong to the same post as the first file.
CREATE OR REPLACE FUNCTION public.content_videos_prepare()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF public.content_video_item(NEW.path) IS DISTINCT FROM NEW.content_item_id
     OR EXISTS (SELECT 1 FROM unnest(NEW.pages) p WHERE public.content_video_item(p) IS DISTINCT FROM NEW.content_item_id) THEN
    RAISE EXCEPTION 'That file does not belong to this post' USING ERRCODE = '22023';
  END IF;
  IF coalesce(cardinality(NEW.pages), 0) > 19 THEN RAISE EXCEPTION 'A post can hold up to 20 pictures' USING ERRCODE = '22023'; END IF;
  PERFORM 1 FROM public.content_items WHERE id = NEW.content_item_id FOR UPDATE;
  NEW.uploaded_by := coalesce(auth.uid(), NEW.uploaded_by); NEW.created_at := now(); NEW.replaced_at := NULL; NEW.deleted_at := NULL;
  NEW.version := 1 + coalesce((SELECT max(version) FROM public.content_videos WHERE content_item_id = NEW.content_item_id), 0);
  UPDATE public.content_videos SET replaced_at = now() WHERE content_item_id = NEW.content_item_id AND replaced_at IS NULL;
  RETURN NEW;
END $$;

-- The nightly clean-up gets every slide, not only the first.
CREATE OR REPLACE FUNCTION public.due_content_videos(_now timestamptz DEFAULT now())
RETURNS TABLE(id uuid, path text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT v.id, f.path FROM (
    SELECT v.* FROM public.content_videos v JOIN public.content_items i ON i.id = v.content_item_id
    WHERE v.deleted_at IS NULL
      AND (i.posted_at < _now - interval '30 days' OR v.replaced_at < _now - interval '30 days' OR i.cancelled_at < _now - interval '30 days')
      AND v.created_at < _now - interval '1 day'
    ORDER BY v.created_at LIMIT 200) v
  CROSS JOIN LATERAL unnest(array_append(v.pages, v.path)) AS f(path)
$$;

-- Work that needs no filming goes from planning straight to being made. The same people as before may do it.
-- One added line in the existing step rules: see the marked line.
DO $do$
DECLARE def text := pg_get_functiondef('public.content_stage_guard()'::regprocedure);
  was text := 'ELSIF OLD.stage = ''Approved'' AND NEW.stage = ''Crewed'' THEN ok := is_founder OR is_contact;';
BEGIN
  IF position('OLD.stage = ''Approved'' AND NEW.stage = ''Editing''' IN def) > 0 THEN RETURN; END IF;
  IF position(was IN def) = 0 THEN RAISE EXCEPTION 'The step rules have changed. Nothing was altered.'; END IF;
  EXECUTE replace(def, was, was || E'\n  ELSIF OLD.stage = ''Approved'' AND NEW.stage = ''Editing'' THEN ok := is_founder OR is_contact;');
END $do$;

-- Clients are told about "a post", not always "a video".
CREATE OR REPLACE FUNCTION public.content_client_alert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NEW.resident_id IS NOT NULL AND NEW.stage = 'Review' AND OLD.stage IS DISTINCT FROM 'Review'
     AND EXISTS (SELECT 1 FROM residents WHERE id = NEW.resident_id AND client_approves_content) THEN
    PERFORM public.notify_client(NEW.resident_id, 'client_approval', 'A post needs your approval',
      NEW.title || ' is ready for you to look at and approve.', '/portal/calendar', 'capprove:' || NEW.id::text || ':' || now()::date::text);
  END IF;
  IF NEW.source = 'client' AND NEW.stage IS DISTINCT FROM OLD.stage AND NEW.stage IN ('Archived','Posted') THEN
    PERFORM public.notify_client(NEW.resident_id, 'client_idea', 'Update on your idea',
      NEW.title || CASE WHEN NEW.stage = 'Posted' THEN ' has been posted.' ELSE ' was not taken forward.' END, '/portal/ideas', 'cideaupd:' || NEW.id::text || NEW.stage);
  END IF;
  RETURN NEW;
END $$;

-- ===== PART 3 of 7. Team alerts and deadlines =====
-- Site 99: change the team on a post, set deadlines, and tell people at once. Adds only. Nothing is removed or renamed.
alter table public.content_crew add column if not exists due_at timestamptz;

create or replace function public.due_words(_at timestamptz) returns text language sql stable set search_path to 'public' as $$
  select case when _at is null then null else trim(to_char(_at at time zone 'Africa/Kampala','Dy FMDD Mon, HH24:MI')) end $$;

-- Staff only (no clients, nobody whose access was removed), and whether their phone alerts are on.
create or replace function public.staff_options() returns table(user_id uuid, phone_on boolean) language sql stable security definer set search_path to 'public' as $$
  select t.user_id, exists(select 1 from push_devices d where d.user_id = t.user_id and d.active)
  from team_members t where t.user_id is not null and is_staff(auth.uid()) and is_staff(t.user_id) $$;

create or replace function public.can_change_team(_content uuid, _uid uuid) returns boolean language sql stable security definer set search_path to 'public' as $$
  select exists(select 1 from content_items i where i.id = _content and is_staff(_uid) and (
    has_any_role(_uid, array['admin','founder','managing_director','creative_director']::app_role[])
    or (i.resident_id is not null and is_resident_handler(i.resident_id, _uid))
    or (i.stage not in ('Posted','Archived') and (can_edit_content(_uid) or has_any_role(_uid, array['operations_manager']::app_role[]))))) $$;

-- Saves the team in one go, then sends each person one alert that covers all their jobs on the post.
create or replace function public.save_content_team(_content uuid, _team jsonb, _gone uuid[] default '{}') returns uuid[] language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); c content_items; j jsonb; was jsonb; r record; told uuid[] := '{}'; client text; mine text; k text; who uuid; n int := 0; ttl text; txt text;
begin
  select * into c from content_items where id = _content for update;
  if not found then raise exception 'Post not found'; end if;
  if not can_change_team(_content, me) then raise exception 'Only the content team, operations, the client''s handler or a founder can change this team.' using errcode = '42501'; end if;
  if jsonb_typeof(_team) <> 'array' then raise exception 'The team could not be read.'; end if;
  select coalesce(jsonb_agg(to_jsonb(x)), '[]') into was from content_crew x where x.content_id = _content;
  delete from content_crew where content_id = _content and id = any(_gone);
  for j in select * from jsonb_array_elements(_team) loop
    n := n + 1;
    if coalesce(trim(j->>'role'),'') = '' then raise exception 'Every job needs a name.'; end if;
    who := nullif(j->>'user_id','')::uuid;
    if who is not null and not is_staff(who) and not exists(select 1 from jsonb_array_elements(was) w where w->>'user_id' = who::text) then raise exception 'That person is not on the Site 99 team.'; end if;
    if nullif(j->>'id','') is null then
      insert into content_crew(content_id, role, user_id, due_at, sort) values (_content, left(trim(j->>'role'),60), who, nullif(j->>'due_at','')::timestamptz, n);
    else
      update content_crew set role = left(trim(j->>'role'),60), user_id = who, due_at = nullif(j->>'due_at','')::timestamptz, sort = n where id = (j->>'id')::uuid and content_id = _content;
      if not found then raise exception 'Somebody else just changed this team. Close this and open it again.'; end if;
    end if;
  end loop;
  select name into client from residents where id = c.resident_id;
  select split_part(coalesce(nullif(trim(display_name),''),'Site 99'),' ',1) into mine from team_members where user_id = me limit 1;
  if c.stage not in ('Posted','Archived','Rejected') and c.cancelled_at is null then
    for r in
      with o as (select (w->>'user_id')::uuid u, string_agg(regexp_replace(w->>'role','^Other: ?',''), ' and ' order by w->>'role') jobs, min((w->>'due_at')::timestamptz) due from jsonb_array_elements(was) w where w->>'user_id' is not null group by 1),
           a as (select user_id u, string_agg(regexp_replace(role,'^Other: ?',''), ' and ' order by role) jobs, min(due_at) due from content_crew where content_id = _content and user_id is not null group by 1)
      select coalesce(a.u,o.u) u, o.jobs was, a.jobs jobs, o.due old_due, a.due due from a full join o on o.u = a.u
      where coalesce(a.u,o.u) is distinct from me and (a.jobs is distinct from o.jobs or a.due is distinct from o.due)
    loop
      if not is_staff(r.u) then continue; end if;
      if r.jobs is null then k := 'crew_removed'; ttl := 'You are off: ' || c.title; txt := concat_ws(' ', coalesce(client || '.', ''), 'You no longer need to work on this.');
      elsif r.was is null then k := 'crew_assigned'; ttl := 'New work: ' || c.title; txt := concat_ws(' ', 'Your job: ' || r.jobs || '.', client || '.', 'Due ' || due_words(r.due) || '.');
      elsif r.jobs is distinct from r.was then k := 'crew_changed'; ttl := 'Your job changed: ' || c.title; txt := concat_ws(' ', 'You are now ' || r.jobs || '.', client || '.', 'Due ' || due_words(r.due) || '.');
      else k := 'crew_deadline'; ttl := case when r.due is null then 'No deadline now: ' else 'New deadline: ' end || c.title; txt := concat_ws(' ', r.jobs || '.', client || '.', 'Due ' || due_words(r.due) || '.');
      end if;
      if staff_notify(r.u, 'tasks', k, left(ttl,120), left(trim(txt) || ' From ' || coalesce(mine,'Site 99') || '.', 240), '/app/content/' || c.ref_no, k || ':' || _content || ':' || r.u || ':' || extract(epoch from clock_timestamp())) then told := told || r.u; end if;
    end loop;
  end if;
  insert into activity_log(actor_id, actor_kind, area, action, summary, entity_type, entity_id) values (me, 'staff', 'content', 'team_changed', 'Changed the team on "' || c.title || '"', 'content_item', _content);
  return told;
end $$;

-- When a post reaches the next step, the people who now have work to do are told.
create or replace function public.content_step_alert() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); client text; r record; ttl text; k text; txt text;
begin
  if me is null or new.stage is not distinct from old.stage or new.cancelled_at is not null or new.stage not in ('Editing','Review','Handover') then return new; end if;
  begin
    select name into client from residents where id = new.resident_id;
    for r in
      select c.user_id u, min(c.due_at) due from content_crew c where new.stage = 'Editing' and c.content_id = new.id and c.role ~* case when new.content_type ~* '(motion|animat)' or (new.content_type ~* '(photo|poster|carousel|still|graphic|image|slide)' and new.content_type !~* '(video|reel|vlog)') then 'edit|design|retouch|animat|illustrat' else 'edit' end and c.user_id is not null group by 1
      union all select distinct x.user_id, null::timestamptz from user_roles x where new.stage = 'Review' and x.role in ('founder','managing_director','creative_director')
      union all select content_handler(new.resident_id), new.scheduled_post_at where new.stage = 'Handover' and new.resident_id is not null
    loop
      if r.u is null or r.u = me or not is_staff(r.u) then continue; end if;
      if new.stage = 'Editing' then k := 'content_edit'; ttl := case when old.stage in ('Review','Handover') then 'Changes needed: ' else 'Ready for you: ' end; txt := concat_ws(' ', client || '.', 'Due ' || due_words(r.due) || '.');
      elsif new.stage = 'Review' then k := 'content_review'; ttl := 'Look and decide: '; txt := concat_ws(' ', client || '.', 'It is ready for you.');
      else k := 'content_post'; ttl := 'Ready to post: '; txt := concat_ws(' ', client || '.', 'Goes out ' || due_words(r.due) || '.'); end if;
      perform staff_notify(r.u, 'tasks', k, left(ttl || new.title,120), coalesce(nullif(trim(txt),''),'Open it to see what to do.'), '/app/content/' || new.ref_no, k || ':' || new.id || ':' || r.u || ':' || extract(epoch from clock_timestamp()));
    end loop;
  exception when others then raise warning 'Step alert failed: %', sqlerrm; end;
  return new;
end $$;
drop trigger if exists content_step_alert_trg on public.content_items;
create trigger content_step_alert_trg after update of stage on public.content_items for each row execute function public.content_step_alert();

-- A job is finished once its own step is over: filming jobs when editing starts, editing and design when the cut is sent.
create or replace function public.run_crew_deadlines() returns integer language plpgsql security definer set search_path to 'public' as $$
declare r record; n int := 0; today date := (now() at time zone 'Africa/Kampala')::date; hr int := extract(hour from now() at time zone 'Africa/Kampala');
begin
  for r in select w.id, w.user_id, w.due_at, w.updated_at, regexp_replace(w.role,'^Other: ?','') job, i.title, i.ref_no, s.name client
    from content_crew w join content_items i on i.id = w.content_id left join residents s on s.id = i.resident_id
    where w.due_at is not null and w.user_id is not null and i.cancelled_at is null and is_staff(w.user_id)
      and i.stage = any(case when w.role ~* 'edit|design' then array['Idea','Approved','Crewed','Scheduled','Shooting','Editing'] else array['Idea','Approved','Crewed','Scheduled','Shooting'] end)
      and w.due_at < now() + interval '24 hours' and w.due_at > now() - interval '5 days'
  loop
    if r.due_at > now() then
      if r.updated_at < now() - interval '2 hours' then n := n + staff_notify(r.user_id,'tasks','crew_due_soon',left('Due soon: ' || r.title,120),concat_ws(' ', r.job || '.', r.client || '.', 'Due ' || due_words(r.due_at) || '.'),'/app/content/' || r.ref_no,'crew-soon:' || r.id || ':' || r.user_id || ':' || extract(epoch from r.due_at)::bigint)::int; end if;
    elsif hr between 9 and 19 then
      n := n + staff_notify(r.user_id,'tasks','crew_overdue',left('Late: ' || r.title,120),concat_ws(' ', r.job || '.', r.client || '.', 'It was due ' || due_words(r.due_at) || '.'),'/app/content/' || r.ref_no,'crew-late:' || r.id || ':' || r.user_id || ':' || extract(epoch from r.due_at)::bigint || ':' || today)::int;
    end if;
  end loop;
  return n;
end $$;

-- To-do tasks: change who does it and when.
create or replace function public.save_task_people(_task uuid, _people uuid[], _due timestamptz) returns uuid[] language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); t leadership_tasks; u uuid; told uuid[] := '{}'; had uuid[]; k text; ttl text;
begin
  select * into t from leadership_tasks where id = _task for update;
  if not found then raise exception 'Task not found'; end if;
  if me is null or not (t.assigned_by = me or is_system_admin(me)) then raise exception 'Only the person who gave this task, or an admin, can change who does it.' using errcode = '42501'; end if;
  if t.status in ('accepted','cancelled') then raise exception 'This task is closed.'; end if;
  if coalesce(array_length(_people,1),0) = 0 then raise exception 'Choose at least one person.'; end if;
  select coalesce(array_agg(user_id),'{}') into had from leadership_task_assignees where task_id = _task;
  foreach u in array _people loop if not is_staff(u) and not u = any(had) then raise exception 'That person is not on the Site 99 team.'; end if; end loop;
  delete from leadership_task_assignees where task_id = _task and not user_id = any(_people);
  insert into leadership_task_assignees(task_id,user_id) select distinct _task, x from unnest(_people) x on conflict do nothing;
  update leadership_tasks set due_at = _due where id = _task;
  for u in select distinct x from unnest(_people || had) x loop
    if u = me or not is_staff(u) then continue; end if;
    if not u = any(had) then k := 'leadership_task_assigned'; ttl := 'New work: ';
    elsif not u = any(_people) then k := 'leadership_task_removed'; ttl := 'You are off: ';
    elsif _due is distinct from t.due_at then k := 'leadership_task_deadline'; ttl := case when _due is null then 'No deadline now: ' else 'New deadline: ' end;
    else continue; end if;
    if staff_notify(u,'tasks',k,left(ttl || t.title,120),case when k = 'leadership_task_removed' then 'You no longer need to do this.' else coalesce('Due ' || due_words(_due) || '.','No deadline.') end,case when k = 'leadership_task_removed' then '/app/todo' else '/app/todo/' || _task end,k || ':' || _task || ':' || u || ':' || extract(epoch from clock_timestamp())) then told := told || u; end if;
  end loop;
  insert into leadership_task_activity(task_id,actor_user_id,event_type,detail) values (_task,me,'reassigned','People or deadline changed');
  return told;
end $$;

-- Being given a client, or a sales follow-up, also sends an alert.
create or replace function public.other_work_alert() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); u uuid; nm text;
begin
  if me is null then return new; end if;
  begin
    if tg_table_name = 'client_assignments' then
      u := new.user_id; if u = me or (tg_op = 'UPDATE' and old.user_id = u) then return new; end if;
      select name into nm from residents where id = new.resident_id;
      perform staff_notify(u,'tasks','client_assigned',left('You now look after ' || coalesce(nm,'a client'),120),'Their posts, shoots and messages come to you.','/app/residents/' || new.resident_id,'client-assigned:' || new.id || ':' || u || ':' || extract(epoch from clock_timestamp()));
    else
      u := new.assigned_user_id; if u = me or new.status <> 'open' or (tg_op = 'UPDATE' and old.assigned_user_id = u) then return new; end if;
      perform staff_notify(u,'tasks','followup_assigned',left('Follow up: ' || new.title,120),'Due ' || due_words(new.due_at) || '.','/app/sales?tab=opportunities&opportunity=' || new.opportunity_id,'followup-assigned:' || new.id || ':' || u || ':' || extract(epoch from clock_timestamp()));
    end if;
  exception when others then raise warning 'Work alert failed: %', sqlerrm; end;
  return new;
end $$;
drop trigger if exists client_assigned_alert on public.client_assignments;
create trigger client_assigned_alert after insert or update of user_id on public.client_assignments for each row execute function public.other_work_alert();
drop trigger if exists followup_assigned_alert on public.sales_followups;
create trigger followup_assigned_alert after insert or update of assigned_user_id on public.sales_followups for each row execute function public.other_work_alert();

revoke all on function public.run_crew_deadlines() from public, anon, authenticated;
revoke all on function public.content_step_alert(), public.other_work_alert() from public, anon, authenticated;
revoke all on function public.save_content_team(uuid,jsonb,uuid[]), public.save_task_people(uuid,uuid[],timestamptz), public.staff_options(), public.can_change_team(uuid,uuid) from public, anon;
grant execute on function public.save_content_team(uuid,jsonb,uuid[]), public.save_task_people(uuid,uuid[],timestamptz), public.staff_options(), public.can_change_team(uuid,uuid), public.due_words(timestamptz) to authenticated;
do $cron$ begin perform cron.schedule('crew-deadlines','*/15 * * * *','select public.run_crew_deadlines()'); end $cron$;

-- ===== PART 4 of 7. Delete a cashbook line, and put it back =====
-- Deleting cashbook lines. A deleted line leaves the book and every total, and waits in cashbook_deleted so it can be put back.
create table if not exists public.cashbook_deleted (
  id uuid primary key, batch uuid not null, line jsonb not null, spend_ids uuid[] not null default '{}',
  reason text not null, deleted_by uuid, deleted_at timestamptz not null default now()
);
create index if not exists cashbook_deleted_batch on public.cashbook_deleted(batch);
alter table public.cashbook_deleted enable row level security;
drop policy if exists "Finance reads deleted lines" on public.cashbook_deleted;
create policy "Finance reads deleted lines" on public.cashbook_deleted for select to authenticated using (public.can_see_finance(auth.uid()));
revoke all on public.cashbook_deleted from public, anon, authenticated;
grant select on public.cashbook_deleted to authenticated;

-- Everything that has to leave together: both sides of a move, a payment's charge, and the lines that reverse it.
create or replace function public.cash_delete_set(_ids uuid[])
returns table(id uuid, doc_number text, entry_date date, who text, direction text, amount_ugx integer, wallet_id uuid, invoice_id uuid, asked boolean, blocked text)
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.can_see_finance(auth.uid()) then raise exception 'Only Finance and Co-founders can delete a line.' using errcode='42501'; end if;
  return query
  with recursive s(sid) as (
    select c.id from cashbook_entries c where c.id = any(_ids)
    union
    select c.id from s join cashbook_entries o on o.id = s.sid
      join cashbook_entries c on c.charge_for_id = o.id or c.reverses_id = o.id or c.transfer_group_id = o.transfer_group_id
  )
  select c.id, c.doc_number, c.entry_date, c.counterparty_name, c.direction, c.amount_ugx, c.wallet_id, c.invoice_id, c.id = any(_ids),
    case when c.transaction_id is not null then 'It came from the payment board. Reverse the payment there.'
         when c.reconciled_at is not null then 'It is matched to a statement. Unmatch it first.'
         when c.charge_for_id is not null and not exists (select 1 from s where s.sid = c.charge_for_id) then 'This charge belongs to a payment. Delete the payment, or edit its charge.'
         when exists (select 1 from period_closes p where p.locked and p.month = date_trunc('month', c.entry_date)::date) then 'That month is closed. A Co-founder must reopen it first.' end
  from s join cashbook_entries c on c.id = s.sid order by c.entry_date, c.doc_number;
end $$;

create or replace function public.delete_cash_entries(_ids uuid[], _reason text)
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare b uuid := gen_random_uuid(); all_ids uuid[]; why text;
begin
  if not public.can_see_finance(auth.uid()) then raise exception 'Only Finance and Co-founders can delete a line.' using errcode='42501'; end if;
  if coalesce(trim(_reason),'') = '' then raise exception 'Say why it is being deleted.'; end if;
  perform 1 from cashbook_entries where cashbook_entries.id = any(_ids) for update;
  select array_agg(d.id), min(coalesce(d.doc_number || ': ', '') || d.blocked) into all_ids, why from cash_delete_set(_ids) d;
  if all_ids is null then raise exception 'That line has already gone.'; end if;
  if why is not null then raise exception '%', why; end if;
  insert into cashbook_deleted(id, batch, line, spend_ids, reason, deleted_by)
    select c.id, b, to_jsonb(c), coalesce((select array_agg(x.id) from shoot_spend x where x.cashbook_entry_id = c.id), '{}'), trim(_reason), auth.uid()
    from cashbook_entries c where c.id = any(all_ids);
  perform set_config('app.money_note', trim(_reason), true);
  delete from cashbook_entries where cashbook_entries.id = any(all_ids);
  perform set_config('app.money_note', '', true);
  return b;
end $$;

create or replace function public.restore_cash_entries(_batch uuid)
returns integer language plpgsql security definer set search_path to 'public' as $$
declare n integer;
begin
  if not public.can_see_finance(auth.uid()) then raise exception 'Only Finance and Co-founders can put a line back.' using errcode='42501'; end if;
  perform 1 from cashbook_deleted where batch = _batch for update;
  if not found then raise exception 'It is already back in the book.'; end if;
  if exists (select 1 from cashbook_deleted d join cashbook_entries c on c.reverses_id = (d.line->>'reverses_id')::uuid where d.batch = _batch) then raise exception 'The line it reversed has been reversed again since.'; end if;
  if exists (select 1 from cashbook_deleted d where d.batch = _batch and d.line->>'reverses_id' is not null
      and not exists (select 1 from cashbook_entries c where c.id = (d.line->>'reverses_id')::uuid)
      and not exists (select 1 from cashbook_deleted o where o.batch = _batch and o.id = (d.line->>'reverses_id')::uuid)) then raise exception 'Put back the line it reverses first.'; end if;
  perform set_config('app.money_note', 'put back', true);
  insert into cashbook_entries select r.* from cashbook_deleted d cross join lateral jsonb_populate_record(null::cashbook_entries, d.line) r where d.batch = _batch;
  get diagnostics n = row_count;
  perform set_config('app.money_note', '', true);
  update shoot_spend x set cashbook_entry_id = d.id from cashbook_deleted d where d.batch = _batch and x.id = any(d.spend_ids) and x.cashbook_entry_id is null;
  delete from cashbook_deleted where batch = _batch;
  return n;
end $$;
revoke all on function public.cash_delete_set(uuid[]), public.delete_cash_entries(uuid[],text), public.restore_cash_entries(uuid) from public, anon;
grant execute on function public.cash_delete_set(uuid[]), public.delete_cash_entries(uuid[],text), public.restore_cash_entries(uuid) to authenticated;
notify pgrst, 'reload schema';

-- ===== PART 5 of 7. Alerts to founders and Finance about money changes =====
-- Tells founders and Finance about every change to money. Adds one private table, four functions and triggers. No existing money record is touched.
create table if not exists public.money_changes (
  id bigint generated always as identity primary key, tx bigint not null default txid_current(), at timestamptz not null default now(),
  actor uuid, audience text not null, kind text not null, title text not null, body text not null default '', path text not null, skip uuid, told_at timestamptz, digest boolean not null default false
);
create index if not exists money_changes_tx on public.money_changes(tx);
create index if not exists money_changes_at on public.money_changes(actor, told_at);
alter table public.money_changes enable row level security;
revoke all on public.money_changes from public, anon, authenticated;

create or replace function public.money_words(_v numeric) returns text language sql immutable set search_path to 'public' as $$ select 'UGX ' || to_char(coalesce(_v,0),'FM999,999,999,990') $$;

-- What changed between two versions of a record, in words. _show names the columns that matter.
create or replace function public.money_diff(_o jsonb, _n jsonb, _show jsonb) returns text language plpgsql stable security definer set search_path to 'public' as $$
declare k text; a text; b text; out_ text[] := '{}';
begin
  for k in select x.key from jsonb_each_text(_show) with ordinality x(key,value,n) order by x.value loop
    if _o->k is not distinct from _n->k then continue; end if;
    a := _o->>k; b := _n->>k;
    if k = 'reconciled_at' then out_ := out_ || case when b is null then 'Unmatched from the statement' when a is null then 'Matched to the statement' end; continue; end if;
    if k in ('note','reference','tid','account_number','purpose','payment_terms') then out_ := out_ || ((_show->>k) || ' changed'); continue; end if;
    if k = 'invoice_id' then out_ := out_ || case when b is null then 'Invoice link removed' else 'Invoice linked' end; continue; end if;
    if k ~ '_ugx$' then a := case when a is null then null else money_words(a::numeric) end; b := case when b is null then null else money_words(b::numeric) end;
    elsif k = 'wallet_id' then select name into a from wallets where id = a::uuid; select name into b from wallets where id = b::uuid;
    elsif k = 'resident_id' then select name into a from residents where id = a::uuid; select name into b from residents where id = b::uuid;
    elsif k = 'project_id' then select title into a from projects where id = a::uuid; select title into b from projects where id = b::uuid;
    elsif k in ('category','status') then a := replace(a,'_',' '); b := replace(b,'_',' ');
    elsif k = 'active' then a := case a when 'true' then 'on' else 'off' end; b := case b when 'true' then 'on' else 'off' end;
    end if;
    out_ := out_ || ((_show->>k) || ': ' || coalesce(nullif(a,''),'none') || ' to ' || coalesce(nullif(b,''),'none'));
  end loop;
  return nullif(array_to_string(out_, '. '), '');
end $$;

create or replace function public.money_change() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare t text := tg_table_name; op text := tg_op; o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) else '{}' end; n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) else '{}' end;
  r jsonb; aud text := 'all'; kind text := 'main'; ttl text; txt text; pth text; sk uuid; d text; acct text; other text; why text; st text; ch boolean;
begin
  begin
    r := case when op = 'DELETE' then o else n end; st := n->>'status'; ch := op = 'UPDATE' and o->>'status' is distinct from n->>'status';
    if t = 'cashbook_entries' then
      pth := '/app/finance/cashbook?month=' || left(r->>'entry_date',7) || case when op = 'DELETE' then '&deleted=1' else coalesce('&find=' || (r->>'doc_number'), '') end;
      select name into acct from wallets where id = (r->>'wallet_id')::uuid;
      why := nullif(current_setting('app.money_note', true), '');
      if r->>'charge_for_id' is not null then kind := 'charge'; end if;
      if r->>'transfer_group_id' is not null and r->>'direction' = 'out' and op <> 'UPDATE' then return null; end if;
      if r->>'transfer_group_id' is not null then
        other := regexp_replace(r->>'counterparty_name','^(From|To) ','');
        ttl := case op when 'INSERT' then 'Moved ' when 'DELETE' then 'Deleted a move of ' else 'Money move changed: ' end || money_words((r->>'amount_ugx')::numeric);
        txt := case when r->>'direction' = 'in' then other || ' to ' || acct else acct || ' to ' || other end || '.';
      else
        ttl := case when op = 'DELETE' then 'Deleted, money ' || (r->>'direction') when op = 'UPDATE' then 'Cashbook line changed' when r->>'reverses_id' is not null then 'Reversal, money ' || (r->>'direction') else 'Money ' || (r->>'direction') end || ': ' || money_words((r->>'amount_ugx')::numeric);
        txt := concat_ws('. ', nullif(trim(r->>'counterparty_name'),''), case when op <> 'UPDATE' then upper(left(r->>'category',1)) || replace(substr(r->>'category',2),'_',' ') end, acct) || '.';
      end if;
      if kind = 'charge' and op <> 'UPDATE' then ttl := 'Charge: ' || money_words((r->>'amount_ugx')::numeric); end if;
      if op = 'INSERT' and why = 'put back' then ttl := 'Put back. ' || ttl; elsif op = 'DELETE' and why is not null then txt := txt || ' Why: ' || why || '.'; end if;
      if op = 'UPDATE' then
        d := money_diff(o, n, '{"amount_ugx":"Amount","direction":"In or out","entry_date":"Date","wallet_id":"Account","category":"Category","counterparty_name":"Who","resident_id":"Client","project_id":"Project","invoice_id":"Invoice","tid":"Transaction ID","reference":"Reference","note":"Note","reconciled_at":"Match"}');
        if d is null then return null; end if; txt := txt || ' ' || d || '.';
      end if;
    elsif t = 'invoices' then
      pth := '/app/finance/invoices' || case when r->>'direction' = 'in' then '?tab=in' else '' end;
      other := case when r->>'direction' = 'in' then 'Bill' else 'Invoice' end || coalesce(' ' || (r->>'number'), '');
      txt := (r->>'party_name') || ', ' || money_words((r->>'total_ugx')::numeric) || '.';
      if op = 'INSERT' then if st = 'draft' or r->>'cash_request_id' is not null or r->>'payment_run_line_id' is not null then return null; end if; ttl := 'New ' || lower(left(other,1)) || substr(other,2);
      elsif op = 'DELETE' then if o->>'status' = 'draft' then return null; end if; ttl := other || ' deleted';
      elsif ch and st in ('approved','void') then ttl := other || ' ' || case st when 'void' then 'cancelled' else st end;
      elsif ch and st = 'sent' and o->>'status' in ('draft','approved') then ttl := other || ' sent';
      elsif st <> 'draft' then d := money_diff(o, n, '{"total_ugx":"Total","due_date":"Due","party_name":"For"}'); if d is null then return null; end if; ttl := other || ' changed'; txt := txt || ' ' || d || '.';
      else return null; end if;
    elsif t = 'cash_requests' then
      pth := '/app/finance/requests'; sk := (r->>'requester')::uuid; txt := (r->>'purpose') || '.'; other := 'Cash request, ' || money_words((r->>'amount_ugx')::numeric);
      if op = 'DELETE' then ttl := other || ' deleted';
      elsif st = 'submitted' and (op = 'INSERT' or ch) then aud := 'finance'; ttl := 'New cash request: ' || money_words((r->>'amount_ugx')::numeric);
      elsif ch and st <> 'paid' then if st = 'md_approved' then aud := 'finance'; end if; ttl := other || ' ' || replace(replace(st,'md_approved','passed the first check'),'_',' '); txt := txt || coalesce(' ' || nullif(n->>'decline_reason',''), '');
      elsif op = 'UPDATE' and o->'amount_ugx' is distinct from n->'amount_ugx' then ttl := 'Cash request changed'; txt := txt || ' ' || money_diff(o,n,'{"amount_ugx":"Amount"}') || '.';
      else return null; end if;
    elsif t = 'payment_run_lines' then
      pth := '/app/finance/payments'; txt := (r->>'payee_name') || ', ' || replace(r->>'category','_',' ') || '.'; other := 'Payment, ' || money_words((r->>'amount_ugx')::numeric);
      if op = 'INSERT' then aud := 'finance'; ttl := 'New payment to approve: ' || money_words((r->>'amount_ugx')::numeric);
      elsif op = 'DELETE' then ttl := other || ' removed';
      elsif o->'amount_ugx' is distinct from n->'amount_ugx' then ttl := 'Payment amount changed'; txt := txt || ' ' || money_diff(o,n,'{"amount_ugx":"Amount"}') || '.';
      elsif ch and st <> 'paid' then if st = 'pending' then aud := 'finance'; end if; ttl := other || ' ' || replace(st,'_',' ');
      else return null; end if;
    elsif t = 'production_fund_budgets' then
      pth := '/app/finance/production-fund'; sk := (r->>'submitted_by')::uuid; txt := to_char((r->>'month')::date,'FMMonth YYYY') || '.';
      if op <> 'DELETE' and st = 'submitted' and (op = 'INSERT' or ch or o->'estimate_ugx' is distinct from n->'estimate_ugx') then aud := 'finance'; ttl := 'Production fund estimate: ' || money_words((n->>'estimate_ugx')::numeric);
      elsif op = 'UPDATE' and (ch or o->'approved_limit_ugx' is distinct from n->'approved_limit_ugx') then ttl := 'Production fund ' || st || case when st = 'approved' then ': ' || money_words((n->>'approved_limit_ugx')::numeric) else '' end;
      else return null; end if;
    elsif t = 'production_fund_requests' then
      pth := '/app/finance/production-fund'; sk := (r->>'requested_by')::uuid; txt := (r->>'purpose') || '.';
      if op = 'INSERT' then aud := 'founder'; ttl := 'Production fund request: ' || money_words((n->>'amount_ugx')::numeric);
      elsif ch and st = 'declined' then ttl := 'Production fund request declined: ' || money_words((n->>'amount_ugx')::numeric);
      else return null; end if;
    elsif t = 'wallets' then
      pth := '/app/finance/accounts'; txt := (r->>'name') || '.';
      if op = 'INSERT' then ttl := 'New account'; elsif op = 'DELETE' then ttl := 'Account deleted';
      else d := money_diff(o,n,'{"opening_balance_ugx":"Opening balance","opening_date":"Opening date","name":"Name","account_number":"Account number","kind":"Kind","active":"In use"}'); if d is null then return null; end if; ttl := 'Account changed: ' || (r->>'name'); txt := d || '.'; end if;
    elsif t = 'loans' then
      pth := '/app/finance/loans'; txt := (r->>'counterparty_name') || '.'; other := 'Loan, ' || money_words((r->>'principal_ugx')::numeric);
      if op = 'INSERT' then ttl := 'New loan: ' || money_words((r->>'principal_ugx')::numeric); elsif op = 'DELETE' then ttl := other || ' deleted';
      else d := money_diff(o,n,'{"principal_ugx":"Amount","agreed_total_ugx":"Total to repay","status":"Status","counterparty_name":"Who"}'); if d is null then return null; end if; ttl := other || ' changed'; txt := txt || ' ' || d || '.'; end if;
    elsif t = 'loan_repayments' then
      pth := '/app/finance/loans'; select counterparty_name || '.' into txt from loans where id = (r->>'loan_id')::uuid; txt := coalesce(txt,'');
      if op = 'INSERT' then ttl := case when n->>'paid_on' is null then 'Loan repayment planned: ' else 'Loan repayment: ' end || money_words((n->>'amount_ugx')::numeric); elsif op = 'DELETE' then ttl := 'Loan repayment deleted: ' || money_words((o->>'amount_ugx')::numeric);
      else d := money_diff(o,n,'{"amount_ugx":"Amount","due_on":"Due","paid_on":"Paid on"}'); if d is null then return null; end if; ttl := 'Loan repayment changed'; txt := trim(txt || ' ' || d || '.'); end if;
    elsif t = 'budgets' then
      pth := '/app/finance/budgets'; txt := initcap(left(replace(r->>'category','_',' '),1)) || substr(replace(r->>'category','_',' '),2) || ', ' || to_char((r->>'month')::date,'FMMonth YYYY') || '.';
      if op = 'INSERT' then ttl := 'New budget: ' || money_words((n->>'cap_ugx')::numeric); elsif op = 'DELETE' then ttl := 'Budget deleted: ' || money_words((o->>'cap_ugx')::numeric);
      else d := money_diff(o,n,'{"cap_ugx":"Limit","category":"Category"}'); if d is null then return null; end if; ttl := 'Budget changed'; txt := txt || ' ' || d || '.'; end if;
    elsif t = 'recurring_payments' then
      pth := '/app/finance/monthly'; txt := (r->>'payee_name') || ', day ' || (r->>'day_of_month') || ' of each month.';
      if op = 'INSERT' then ttl := 'New monthly payment: ' || money_words((n->>'amount_ugx')::numeric); elsif op = 'DELETE' then ttl := 'Monthly payment deleted: ' || money_words((o->>'amount_ugx')::numeric);
      else d := money_diff(o,n,'{"amount_ugx":"Amount","payee_name":"Who","day_of_month":"Day","active":"Running"}'); if d is null then return null; end if; ttl := 'Monthly payment changed'; txt := txt || ' ' || d || '.'; end if;
    elsif t = 'period_closes' then
      pth := '/app/finance/cashbook?month=' || left(r->>'month',7); other := to_char((r->>'month')::date,'FMMonth YYYY'); txt := '';
      if op = 'DELETE' or (op = 'UPDATE' and (o->>'locked')::boolean and not (n->>'locked')::boolean) then ttl := other || ' was reopened'; elsif (n->>'locked')::boolean and (op = 'INSERT' or not (o->>'locked')::boolean) then ttl := other || ' is closed'; txt := 'Finance and a Co-founder have both signed.';
      elsif op = 'UPDATE' and (o->'finance_signed_at' is distinct from n->'finance_signed_at' or o->'founder_signed_at' is distinct from n->'founder_signed_at') then ttl := other || ' was signed off'; txt := 'One more signature closes it.'; else return null; end if;
    elsif t = 'client_funds' then
      select name || '.' into txt from residents where id = (r->>'resident_id')::uuid; txt := coalesce(txt,''); pth := '/app/residents/' || (r->>'resident_id'); other := case r->>'direction' when 'refund' then 'Client money refunded: ' else 'Client money received: ' end || money_words((r->>'amount_ugx')::numeric);
      if op = 'INSERT' then ttl := other; elsif op = 'DELETE' then ttl := 'Deleted. ' || other; else d := money_diff(o,n,'{"amount_ugx":"Amount","direction":"Kind","received_on":"Date","resident_id":"Client"}'); if d is null then return null; end if; ttl := 'Client money changed'; txt := trim(txt || ' ' || d || '.'); end if;
    elsif t = 'shoot_spend' then
      select x.name || '.' into txt from residents x where x.id = (r->>'resident_id')::uuid; txt := trim(initcap(replace(r->>'category','_',' ')) || '. ' || coalesce(txt,'')); pth := '/app/shoots/' || (r->>'shoot_day_id'); other := money_words((r->>'amount_ugx')::numeric);
      if op = 'INSERT' then ttl := 'Shoot day spending: ' || other; elsif op = 'DELETE' then ttl := 'Shoot day spending deleted: ' || other; else d := money_diff(o,n,'{"amount_ugx":"Amount","payer":"Paid by","category":"Category","spent_on":"Date"}'); if d is null then return null; end if; ttl := 'Shoot day spending changed'; txt := txt || ' ' || d || '.'; end if;
    elsif t = 'talent_bookings' then
      select x.name || '.' into txt from talent x where x.id = (r->>'talent_id')::uuid; txt := coalesce(txt,''); pth := '/app/talent/roster?who=' || (r->>'talent_id'); other := money_words((r->>'fee_ugx')::numeric);
      if op = 'INSERT' and (n->>'fee_ugx')::numeric > 0 then ttl := 'Talent booked: ' || other; elsif op = 'DELETE' and (o->>'fee_ugx')::numeric > 0 then ttl := 'Talent booking deleted: ' || other;
      elsif op = 'UPDATE' then d := money_diff(o,n,'{"fee_ugx":"Fee"}'); if d is not null then ttl := 'Talent fee changed'; txt := trim(txt || ' ' || d || '.'); elsif ch and st in ('paid','cancelled') and (n->>'fee_ugx')::numeric > 0 then ttl := 'Talent booking ' || st || ': ' || other; else return null; end if; else return null; end if;
    elsif t = 'resident_contracts' then
      select x.name || '.' into txt from residents x where x.id = (r->>'resident_id')::uuid; txt := coalesce(txt,''); pth := '/app/residents/' || (r->>'resident_id');
      if op = 'INSERT' then if coalesce((n->>'value_ugx')::numeric,0) + coalesce((n->>'monthly_retainer_ugx')::numeric,0) = 0 then return null; end if; ttl := 'New contract: ' || money_words(coalesce(nullif((n->>'value_ugx')::numeric,0),(n->>'monthly_retainer_ugx')::numeric)) || case when coalesce((n->>'value_ugx')::numeric,0) = 0 then ' a month' else '' end;
      elsif op = 'DELETE' then ttl := 'Contract deleted'; else d := money_diff(o,n,'{"value_ugx":"Value","monthly_retainer_ugx":"Monthly fee","paid_before_system_ugx":"Paid before the system","months":"Months"}'); if d is null then return null; end if; ttl := 'Contract money changed'; txt := trim(txt || ' ' || d || '.'); end if;
    elsif t = 'residents' then
      d := money_diff(o,n,'{"retainer_ugx":"Monthly fee"}'); if d is null then return null; end if; ttl := 'Client fee changed: ' || (n->>'name'); txt := d || '.'; pth := '/app/residents/' || (n->>'id');
    elsif t = 'staff_pay' then
      -- Finance cannot open salaries, so only founders hear, and the figure stays off the phone screen.
      aud := 'founder'; if op = 'UPDATE' and o->'base_salary_ugx' is not distinct from n->'base_salary_ugx' and o->'head_bonus_ugx' is not distinct from n->'head_bonus_ugx' then return null; end if;
      select display_name into other from team_members where user_id = (r->>'user_id')::uuid limit 1; ttl := 'Pay ' || case op when 'INSERT' then 'set' when 'DELETE' then 'removed' else 'changed' end || ': ' || coalesce(other,'a team member'); txt := 'Open their record to see the amount.'; pth := '/app/ops/people?person=' || (r->>'user_id');
    elsif t = 'finance_settings' then
      d := money_diff(o,n,'{"dual_pin_threshold_ugx":"Two PINs needed from"}'); if d is null then return null; end if; ttl := 'Payment safety limit changed'; txt := d || '.'; pth := '/app/finance/office';
    else return null; end if;
    insert into money_changes(actor, audience, kind, title, body, path, skip) values (auth.uid(), aud, kind, left(ttl,120), coalesce(txt,''), pth, sk);
  exception when others then raise warning 'Money alert failed: %', sqlerrm; end;
  return null;
end $$;

-- Runs once when the whole save is finished, so a move with its charge is one alert, and twenty lines are one alert.
create or replace function public.money_tell() returns trigger language plpgsql security definer set search_path to 'public' as $$
declare u record; m record; me text; ttl text; txt text; pth text; recent int; slot timestamptz; k text; n int; quiet boolean;
begin
  begin
    if not exists (select 1 from money_changes where id = new.id and told_at is null) then return null; end if;
    select count(distinct tx) into recent from money_changes where actor is not distinct from new.actor and tx <> new.tx and told_at > now() - interval '10 minutes';
    quiet := recent >= 5; slot := to_timestamp(floor(extract(epoch from now()) / 600) * 600);
    update money_changes set told_at = clock_timestamp(), digest = quiet where tx = new.tx and told_at is null;
    if new.actor is null then me := 'The system'; else select nullif(trim(display_name),'') into me from team_members where user_id = new.actor limit 1; me := coalesce(me,'Someone'); end if;
    for u in select user_id, bool_or(role = 'founder') founder from user_roles where role in ('founder','finance_ops') and user_id is distinct from new.actor group by user_id loop
      select count(*) filter (where kind = 'main') mains, count(*) alls, (array_agg(title order by (kind = 'main') desc, id))[1:3] tops, (array_agg(body order by (kind = 'main') desc, id))[1] body1, (array_agg(path order by (kind = 'main') desc, id))[1] path1, count(distinct split_part(path,'&',1)) places, string_agg(title,'. ' order by id) filter (where kind = 'charge') charges
        into m from money_changes where tx = new.tx and (audience = 'all' or (audience = 'founder') = u.founder) and skip is distinct from u.user_id;
      if m.alls = 0 then continue; end if;
      n := case when m.mains = 0 then m.alls else m.mains end;
      if quiet then
        select count(*) into n from money_changes where digest and kind = 'main' and actor is not distinct from new.actor and told_at >= slot and (audience = 'all' or (audience = 'founder') = u.founder) and skip is distinct from u.user_id;
        n := greatest(n,1); ttl := left('More money changes by ' || me, 120); txt := left(n || case when n = 1 then ' more change. ' else ' more changes. ' end || 'Latest: ' || m.tops[1] || '. ' || m.body1, 240); k := 'money-more:' || coalesce(new.actor::text,'system') || ':' || extract(epoch from slot)::bigint || ':' || u.user_id; pth := split_part(m.path1,'&',1);
        if staff_notify(u.user_id, 'finance', 'money_changes', ttl, txt, pth, k) then update push_outbox set available_at = slot + interval '10 minutes' where event_key = k;
        else
          update push_outbox set body = txt, path = pth where event_key = k and status = 'pending';
          update inbox_messages set body = txt, link_path = pth where target_user = u.user_id and subject = ttl and created_at >= slot;
          delete from inbox_reads where user_id = u.user_id and message_id in (select id from inbox_messages where target_user = u.user_id and subject = ttl and created_at >= slot);
        end if;
      else
        if n = 1 then ttl := m.tops[1]; txt := concat_ws(' ', nullif(m.body1,''), case when m.mains = 1 then m.charges || '.' end, 'By ' || me || '.'); pth := m.path1;
        else ttl := n || ' money changes by ' || me; txt := array_to_string(m.tops,'. ') || case when n > 3 then '. And ' || n - 3 || ' more.' else '.' end; pth := split_part(m.path1,'&',1); end if;
        perform staff_notify(u.user_id, 'finance', 'money_change', left(ttl,120), left(trim(txt),240), pth, 'money:' || new.tx || ':' || new.id || ':' || u.user_id);
      end if;
    end loop;
    delete from money_changes where at < now() - interval '180 days';
  exception when others then raise warning 'Money alert failed: %', sqlerrm; end;
  return null;
end $$;
revoke all on function public.money_change(), public.money_tell(), public.money_diff(jsonb,jsonb,jsonb) from public, anon, authenticated;
drop trigger if exists money_tell_trg on public.money_changes;
create constraint trigger money_tell_trg after insert on public.money_changes deferrable initially deferred for each row execute function public.money_tell();

do $$ declare t text; begin
  foreach t in array array['cashbook_entries','invoices','cash_requests','payment_run_lines','production_fund_budgets','production_fund_requests','wallets','loans','loan_repayments','budgets','recurring_payments','period_closes','client_funds','shoot_spend','talent_bookings','resident_contracts','staff_pay'] loop
    execute format('drop trigger if exists money_change_trg on public.%I', t);
    execute format('create trigger money_change_trg after insert or update or delete on public.%I for each row execute function public.money_change()', t);
  end loop;
  foreach t in array array['residents','finance_settings'] loop
    execute format('drop trigger if exists money_change_trg on public.%I', t);
    execute format('create trigger money_change_trg after update on public.%I for each row execute function public.money_change()', t);
  end loop;
end $$;

-- ===== PART 6 of 7. Founders can send a post back and correct its name or type =====
-- Lets founders send a post back a step and correct its name or type after planning. Adds two functions; the lock on names keeps working for everyone else.
create or replace function public.can_fix_posts() returns boolean language sql stable security definer set search_path to 'public' as $$ select public.has_any_role(auth.uid(), array['admin','founder','managing_director','creative_director']::app_role[]) $$;
create or replace function public.content_items_lock_provenance() returns trigger language plpgsql set search_path to 'public' as $function$
BEGIN
  NEW.ref_no := OLD.ref_no;
  NEW.added_by := OLD.added_by;
  NEW.added_on := OLD.added_on;
  IF OLD.stage <> 'Idea' THEN
    IF coalesce(current_setting('app.founder_fix', true), '') <> 'on' THEN
      NEW.title := OLD.title;
      NEW.content_type := OLD.content_type;
    END IF;
    NEW.resident_id := OLD.resident_id;
    NEW.project_id := OLD.project_id;
  END IF;
  RETURN NEW;
END;
$function$;
create or replace function public.founder_fix_post(_id uuid, _stage text default null, _title text default null, _type text default null) returns void language plpgsql security definer set search_path to 'public' as $$
declare c content_items; steps text[] := array['Idea','Approved','Crewed','Scheduled','Shooting','Editing','Review','Handover','Posted','Archived'];
begin
  if not can_fix_posts() then raise exception 'Only a founder can do this.' using errcode='42501'; end if;
  select * into c from content_items where id=_id for update;
  if not found then raise exception 'Post not found'; end if;
  if _title is not null and trim(_title)='' then raise exception 'A post needs a name.'; end if;
  if _stage is not null and (_stage not in ('Approved','Editing','Review','Handover') or coalesce(array_position(steps,_stage) >= array_position(steps,c.stage), true)) then raise exception 'It can only go back to an earlier step.'; end if;
  perform set_config('app.founder_fix','on',true), set_config('app.shoot_sync','on',true);
  update content_items set title=coalesce(trim(_title),title), content_type=coalesce(_type,content_type), stage=coalesce(_stage,stage),
    posted_at=case when _stage is null then posted_at end, posted_from=case when _stage is null then posted_from end, posted_to=case when _stage is null then posted_to end, metrics_due_at=case when _stage is null then metrics_due_at end,
    founder_approved_at=case when _stage in ('Approved','Editing','Review') then null else founder_approved_at end, editor_done_at=case when _stage in ('Approved','Editing') then null else editor_done_at end
   where id=_id;
  perform set_config('app.founder_fix','off',true), set_config('app.shoot_sync','off',true);
end $$;
revoke all on function public.can_fix_posts(), public.founder_fix_post(uuid,text,text,text) from public, anon;
grant execute on function public.can_fix_posts(), public.founder_fix_post(uuid,text,text,text) to authenticated;
notify pgrst, 'reload schema';

-- ===== PART 7 of 7. Files and contracts in chat =====
-- Files and contracts in team chat. Adds one column, one private file store and three rules. No message is changed.
-- What was attached: name, size, type and where it is kept.
alter table public.chat_messages add column if not exists files jsonb;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'chat_messages_files_check' and conrelid = 'public.chat_messages'::regclass) then
    alter table public.chat_messages add constraint chat_messages_files_check check (files is null or (jsonb_typeof(files) = 'array' and jsonb_array_length(files) between 1 and 10));
  end if;
end $$;
-- Private, 25 MB for each file. Each chat has its own folder.
insert into storage.buckets (id, name, public, file_size_limit) values ('chat-files', 'chat-files', false, 26214400)
on conflict (id) do update set public = false, file_size_limit = 26214400;
-- Only the people in a chat can open what is in its folder. Not founders, not admins, unless they are in the chat.
drop policy if exists "Chat members read chat files" on storage.objects;
create policy "Chat members read chat files" on storage.objects for select to authenticated using (bucket_id = 'chat-files' and exists (select 1 from public.chat_participants p where p.thread_id::text = (storage.foldername(objects.name))[1] and p.user_id = auth.uid()));
drop policy if exists "Chat members add chat files" on storage.objects;
create policy "Chat members add chat files" on storage.objects for insert to authenticated with check (bucket_id = 'chat-files' and exists (select 1 from public.chat_participants p where p.thread_id::text = (storage.foldername(objects.name))[1] and p.user_id = auth.uid()));
drop policy if exists "Senders delete their chat files" on storage.objects;
create policy "Senders delete their chat files" on storage.objects for delete to authenticated using (bucket_id = 'chat-files' and owner_id = auth.uid()::text);
notify pgrst, 'reload schema';

-- The answer you should see: seven rows, each saying ready.
select * from (values
  ('1 Payments', case when pg_get_functiondef('public.record_payment'::regproc) like '%WRONG_PIN%' then 'ready' else 'MISSING' end),
  ('2 Picture uploads', case when exists (select 1 from storage.buckets where id = 'content-videos' and 'image/jpeg' = any(allowed_mime_types)) and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'content_videos' and column_name = 'pages') then 'ready' else 'MISSING' end),
  ('3 Team alerts', case when exists (select 1 from cron.job where jobname = 'crew-deadlines') and to_regprocedure('public.save_content_team(uuid,jsonb,uuid[])') is not null then 'ready' else 'MISSING' end),
  ('4 Cashbook deleting', case when to_regprocedure('public.delete_cash_entries(uuid[],text)') is not null then 'ready' else 'MISSING' end),
  ('5 Money alerts', case when (select count(*) from pg_trigger where tgname = 'money_change_trg') = 19 then 'ready' else 'MISSING' end),
  ('6 Founder corrections', case when to_regprocedure('public.founder_fix_post(uuid,text,text,text)') is not null then 'ready' else 'MISSING' end),
  ('7 Files in chat', case when exists (select 1 from storage.buckets where id = 'chat-files' and not public) and (select count(*) from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname in ('Chat members read chat files','Chat members add chat files','Senders delete their chat files')) = 3 and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'chat_messages' and column_name = 'files') then 'ready' else 'MISSING' end)
) as done(part, result) order by part;
