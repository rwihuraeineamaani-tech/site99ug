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
      select c.user_id u, min(c.due_at) due from content_crew c where new.stage = 'Editing' and c.content_id = new.id and c.role ~* 'edit' and c.user_id is not null group by 1
      union all select distinct x.user_id, null::timestamptz from user_roles x where new.stage = 'Review' and x.role in ('founder','managing_director','creative_director')
      union all select content_handler(new.resident_id), new.scheduled_post_at where new.stage = 'Handover' and new.resident_id is not null
    loop
      if r.u is null or r.u = me or not is_staff(r.u) then continue; end if;
      if new.stage = 'Editing' then k := 'content_edit'; ttl := case when old.stage in ('Review','Handover') then 'Changes needed: ' else 'Ready to edit: ' end; txt := concat_ws(' ', client || '.', 'Due ' || due_words(r.due) || '.');
      elsif new.stage = 'Review' then k := 'content_review'; ttl := 'Watch and decide: '; txt := concat_ws(' ', client || '.', 'The cut is ready for you.');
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
select cron.schedule('crew-deadlines','*/15 * * * *','select public.run_crew_deadlines()');
