-- SITE 99 DATABASE UPDATE: client performance, Tameem Effect active, morning brief fixed. 2 January 2027
-- Paste all of this into Lovable: More, Cloud, SQL editor. Then press Run once. Safe to run again.
-- It adds things. The only things it changes: Tameem Effect becomes Active, and the morning brief stops failing.

-- 1. The morning brief failed every day for anyone with a clear day, so nobody got it.
CREATE OR REPLACE FUNCTION public.run_staff_morning_brief()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _today date := (now() AT TIME ZONE 'Africa/Kampala')::date;
  _dow int := extract(isodow FROM _today);
  _s public.attendance_settings; r record; _n int := 0; _parts text[]; _short text[];
  _tasks_today int; _tasks_late int; _tasks_week int; _oldest text; _approvals int; _posts text; _post_n int; _shoots text; _cal text; _metrics int;
BEGIN
  SELECT * INTO _s FROM public.attendance_settings LIMIT 1;
  FOR r IN SELECT * FROM public.active_staff_ids() LOOP
    _parts := '{}'; _short := '{}';
    SELECT count(*) FILTER (WHERE (t.due_at AT TIME ZONE 'Africa/Kampala')::date = _today),
           count(*) FILTER (WHERE t.due_at < now()),
           count(*) FILTER (WHERE (t.due_at AT TIME ZONE 'Africa/Kampala')::date BETWEEN _today + 1 AND _today + 7)
      INTO _tasks_today, _tasks_late, _tasks_week
      FROM public.leadership_tasks t JOIN public.leadership_task_assignees a ON a.task_id = t.id
      WHERE a.user_id = r.uid AND t.status NOT IN ('accepted','cancelled');
    SELECT t.title INTO _oldest FROM public.leadership_tasks t JOIN public.leadership_task_assignees a ON a.task_id = t.id
      WHERE a.user_id = r.uid AND t.status NOT IN ('accepted','cancelled') ORDER BY t.created_at LIMIT 1;
    SELECT count(*) INTO _approvals FROM public.approval_tasks WHERE assigned_user_id = r.uid AND status = 'pending';
    SELECT string_agg(to_char(c.scheduled_post_at AT TIME ZONE 'Africa/Kampala','HH24:MI') || ' ' || res.name || ': ' || c.title, E'\n' ORDER BY c.scheduled_post_at), count(*)
      INTO _posts, _post_n
      FROM public.content_items c JOIN public.residents res ON res.id = c.resident_id
      WHERE public.content_handler(c.resident_id) = r.uid AND c.stage NOT IN ('Posted','Archived') AND c.cancelled_at IS NULL
        AND (c.scheduled_post_at AT TIME ZONE 'Africa/Kampala')::date = _today;
    SELECT count(*) INTO _metrics FROM public.content_items c
      WHERE public.content_handler(c.resident_id) = r.uid AND c.metrics_due_at IS NOT NULL AND c.metrics_filled_at IS NULL AND c.metrics_due_at <= _today + 1;
    SELECT string_agg(DISTINCT res.name || coalesce(' at ' || s.call_time, ''), ', ') INTO _shoots
      FROM public.shoot_days s JOIN public.residents res ON res.id = s.resident_id
      WHERE s.shoot_date = _today AND s.status <> 'cancelled' AND (
        public.content_handler(s.resident_id) = r.uid OR EXISTS (
          SELECT 1 FROM public.shoot_day_items i JOIN public.content_crew cc ON cc.content_id = i.content_id
          WHERE i.shoot_day_id = s.id AND cc.user_id = r.uid));
    SELECT string_agg(coalesce(to_char(ci.start_time,'HH24:MI') || ' ', '') || ci.title, ', ' ORDER BY ci.start_time) INTO _cal
      FROM public.calendar_items ci WHERE ci.owner_user_id = r.uid AND ci.start_date = _today AND coalesce(ci.freq,'none') IN ('none','');

    IF _post_n > 0 THEN _parts := _parts || ('Posting today:' || E'\n' || _posts); _short := _short || (_post_n || ' post(s)'); END IF;
    IF _shoots IS NOT NULL THEN _parts := _parts || ('Shoot today: ' || _shoots); _short := _short || ('shoot: ' || _shoots); END IF;
    IF _tasks_today > 0 THEN _parts := _parts || (_tasks_today || ' task(s) due today.'); _short := _short || (_tasks_today || ' due today'); END IF;
    IF _tasks_late > 0 THEN _parts := _parts || (_tasks_late || ' task(s) are overdue.'); _short := _short || (_tasks_late || ' overdue'); END IF;
    IF _approvals > 0 THEN _parts := _parts || (_approvals || ' approval(s) waiting on you.'); _short := _short || (_approvals || ' to approve'); END IF;
    IF _metrics > 0 THEN _parts := _parts || (_metrics || ' video(s) need their numbers by tomorrow.'); _short := _short || (_metrics || ' numbers due'); END IF;
    IF _cal IS NOT NULL THEN _parts := _parts || ('In your calendar: ' || _cal); END IF;
    IF coalesce(array_length(_parts,1),0) = 0 THEN
      _parts := _parts || CASE WHEN _tasks_week > 0 THEN 'A clear morning. ' || _tasks_week || ' task(s) land later this week, a head start now saves a rush later.'
        WHEN _oldest IS NOT NULL THEN 'Nothing is due today. Your oldest open task is "' || _oldest || '", today is a good day to close it.'
        ELSE 'Nothing booked for you today. Check the content pipeline for ideas that need a hand.' END;
      _short := _short || 'clear day, open your brief'::text;
    END IF;
    IF _s.enabled AND _dow = ANY(_s.work_days) AND NOT (r.uid = ANY(coalesce(_s.exempt_user_ids,'{}'))) THEN
      _parts := _parts || ('Clock in before ' || to_char(_s.cutoff_time,'HH24:MI') || '.');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.push_outbox WHERE event_key = 'morning-brief:' || r.uid || ':' || _today) THEN
      INSERT INTO public.inbox_messages (kind, subject, body, author, audience, target_user, link_path)
      VALUES ('brief', 'Your day, ' || to_char(_today, 'Dy DD Mon'), array_to_string(_parts, E'\n\n'), NULL, 'person', r.uid, '/app/inbox');
      PERFORM public.staff_notify(r.uid, 'tasks', 'morning_brief', 'Your day at a glance', initcap(left(array_to_string(_short, ', '), 230)) || '.', '/app/inbox', 'morning-brief:' || r.uid || ':' || _today, false);
      _n := _n + 1;
    END IF;
  END LOOP;
  RETURN _n;
END $function$
;

-- 2. A client can be active without a contract, when a founder says so.
alter table public.residents add column if not exists no_contract boolean not null default false;
CREATE OR REPLACE FUNCTION public.recompute_resident_lifecycle(_resident_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE c resident_contracts; s text; r residents; enforce boolean; onboarded boolean; life text; label text;
  handler uuid; prev resident_contracts;
BEGIN
  PERFORM set_config('app.lifecycle_sync','on',true);
  FOR c IN SELECT * FROM resident_contracts WHERE resident_id = _resident_id LOOP
    s := public.contract_effective_status(c);
    IF s IS DISTINCT FROM c.status THEN
      UPDATE resident_contracts SET status = s, updated_at = now(),
        completed_at = CASE WHEN s = 'complete' THEN coalesce(completed_at, now()) ELSE completed_at END
      WHERE id = c.id;
    END IF;
  END LOOP;

  SELECT * INTO r FROM residents WHERE id = _resident_id;
  IF NOT FOUND THEN RETURN NULL; END IF;
  handler := coalesce(r.handler_user_id, r.contact_user_id);

  -- automatic KPI bonuses (awaiting management confirmation)
  IF handler IS NOT NULL THEN
    INSERT INTO kpi_contract_bonuses(resident_id,user_id,contract_id,kind,contract_value_ugx,percent,amount_ugx,month,confirmed_by,note,status)
    SELECT c2.resident_id, handler, c2.id, 'end', coalesce(c2.value_ugx,0), 10, round(coalesce(c2.value_ugx,0)*0.10),
           date_trunc('month', coalesce(c2.completed_at, now()) AT TIME ZONE 'Africa/Kampala')::date, NULL,
           'Automatic: contract completed and paid', 'pending'
    FROM resident_contracts c2
    WHERE c2.resident_id = _resident_id AND c2.status IN ('complete','renewed')
      AND NOT EXISTS (SELECT 1 FROM kpi_contract_bonuses b WHERE b.contract_id = c2.id AND b.kind = 'end');
    INSERT INTO kpi_contract_bonuses(resident_id,user_id,contract_id,kind,contract_value_ugx,percent,amount_ugx,month,confirmed_by,note,status)
    SELECT p.resident_id, handler, p.id, 'renewal', coalesce(p.value_ugx,0), 5, round(coalesce(p.value_ugx,0)*0.05),
           date_trunc('month', now() AT TIME ZONE 'Africa/Kampala')::date, NULL, 'Automatic: client renewed', 'pending'
    FROM resident_contracts p
    WHERE p.resident_id = _resident_id
      AND EXISTS (SELECT 1 FROM resident_contracts n WHERE n.renewed_from_id = p.id AND n.status IN ('signed','active','renewal_due','renewed','complete','ended_unpaid'))
      AND NOT EXISTS (SELECT 1 FROM kpi_contract_bonuses b WHERE b.contract_id = p.id AND b.kind = 'renewal');
  END IF;

  -- A founder decided this client is active without a contract.
  IF r.no_contract AND r.archived_at IS NULL AND NOT EXISTS (SELECT 1 FROM resident_contracts WHERE resident_id = _resident_id AND status IN ('active','renewal_due','signed')) THEN
    IF r.lifecycle_status IS DISTINCT FROM 'active' OR r.status IS DISTINCT FROM 'Active' THEN UPDATE residents SET lifecycle_status = 'active', status = 'Active', updated_at = now() WHERE id = _resident_id; END IF;
    RETURN 'active';
  END IF;

  SELECT enforce_client_status INTO enforce FROM contract_lifecycle_settings WHERE id;
  IF NOT coalesce(enforce,false) AND NOT EXISTS (SELECT 1 FROM resident_contracts WHERE resident_id = _resident_id) THEN
    RETURN r.lifecycle_status;
  END IF;

  onboarded := coalesce(r.onboarding_status,'') = 'complete'
    AND NOT EXISTS (SELECT 1 FROM resident_onboarding_steps WHERE resident_id = _resident_id AND status NOT IN ('complete','not_needed'));

  IF EXISTS (SELECT 1 FROM resident_contracts WHERE resident_id = _resident_id AND status = 'renewal_due') AND onboarded THEN life := 'renewal_due';
  ELSIF EXISTS (SELECT 1 FROM resident_contracts WHERE resident_id = _resident_id AND status = 'active') AND onboarded THEN life := 'active';
  ELSIF EXISTS (SELECT 1 FROM resident_contracts WHERE resident_id = _resident_id AND status IN ('signed','active','renewal_due','draft')) THEN life := 'onboarding';
  ELSIF EXISTS (SELECT 1 FROM resident_contracts WHERE resident_id = _resident_id AND status = 'ended_unpaid') THEN life := 'ended_unpaid';
  ELSIF EXISTS (SELECT 1 FROM resident_contracts WHERE resident_id = _resident_id AND status IN ('complete','renewed','archived')) THEN life := 'complete';
  ELSE life := 'onboarding';
  END IF;
  label := CASE life WHEN 'active' THEN 'Active' WHEN 'renewal_due' THEN 'Renewal due' WHEN 'complete' THEN 'Complete'
                     WHEN 'ended_unpaid' THEN 'Balance owed' ELSE 'Onboarding' END;
  IF r.lifecycle_status IS DISTINCT FROM life OR r.status IS DISTINCT FROM label THEN
    UPDATE residents SET lifecycle_status = life, status = label, updated_at = now() WHERE id = _resident_id;
  END IF;
  RETURN life;
END $function$
;
create or replace function public.set_no_contract(_id uuid, _on boolean) returns text language plpgsql security definer set search_path to 'public' as $f$
begin
  if not is_founder(auth.uid()) then raise exception 'Only a founder can do this.' using errcode = '42501'; end if;
  update residents set no_contract = coalesce(_on,false) where id = _id;
  if not found then raise exception 'That client was not found.'; end if;
  insert into activity_log(actor_id, actor_kind, area, action, summary, entity_type, entity_id) values (auth.uid(), 'staff', 'Residents', 'no_contract', case when _on then 'Made active without a contract' else 'Needs a contract again' end, 'resident', _id);
  return recompute_resident_lifecycle(_id);
end $f$;
-- Nobody but a founder can set it, even by writing to the table directly.
create or replace function public.no_contract_guard() returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin
  if auth.uid() is not null and not is_founder(auth.uid()) then
    if tg_op = 'INSERT' then new.no_contract := false; elsif new.no_contract is distinct from old.no_contract then raise exception 'Only a founder can do this.' using errcode = '42501'; end if;
  end if;
  return new;
end $f$;
drop trigger if exists residents_no_contract_guard on public.residents;
create trigger residents_no_contract_guard before insert or update on public.residents for each row execute function public.no_contract_guard();

-- 3. Numbers for each post on each day, comments worth reading, and the evening review.
create table if not exists public.post_numbers (
  id uuid primary key default gen_random_uuid(), content_id uuid not null references public.content_items(id) on delete cascade, platform text not null, on_date date not null,
  views bigint check (views >= 0), likes bigint check (likes >= 0), comments bigint check (comments >= 0), shares bigint check (shares >= 0), saves bigint check (saves >= 0),
  captured_at timestamptz not null default now(), unique (content_id, platform, on_date));
create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(), content_id uuid not null references public.content_items(id) on delete cascade, platform text not null, author text not null default '', body text not null,
  kind text not null default 'other' check (kind in ('question','lead','complaint','praise','idea','other')), why text, found_on date not null, handled_at timestamptz, handled_by uuid, created_at timestamptz not null default now());
create unique index if not exists post_comments_once on public.post_comments (content_id, platform, author, md5(body));
create table if not exists public.client_reviews (
  id uuid primary key default gen_random_uuid(), resident_id uuid not null references public.residents(id) on delete cascade, on_date date not null,
  headline text not null, working text, not_working text, attention jsonb not null default '[]'::jsonb check (jsonb_typeof(attention) = 'array'), followers jsonb not null default '{}'::jsonb, missed text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (resident_id, on_date));
alter table public.post_numbers enable row level security; alter table public.post_comments enable row level security; alter table public.client_reviews enable row level security;
revoke all on public.post_numbers, public.post_comments, public.client_reviews from anon, authenticated;
grant select on public.post_numbers, public.post_comments, public.client_reviews to authenticated;
grant all on public.post_numbers, public.post_comments, public.client_reviews to service_role;
drop policy if exists "Staff read post numbers" on public.post_numbers; create policy "Staff read post numbers" on public.post_numbers for select to authenticated using (public.is_staff(auth.uid()));
drop policy if exists "Staff read post comments" on public.post_comments; create policy "Staff read post comments" on public.post_comments for select to authenticated using (public.is_staff(auth.uid()));
drop policy if exists "Staff read client reviews" on public.client_reviews; create policy "Staff read client reviews" on public.client_reviews for select to authenticated using (public.is_staff(auth.uid()));

-- The team ticks things off.
create or replace function public.comment_handled(_id uuid, _done boolean) returns void language plpgsql security definer set search_path to 'public' as $f$
begin
  if not is_staff(auth.uid()) then raise exception 'Only the team can do this.' using errcode = '42501'; end if;
  update post_comments set handled_at = case when _done then now() end, handled_by = case when _done then auth.uid() end where id = _id;
end $f$;
create or replace function public.review_item_done(_review uuid, _n int, _done boolean) returns void language plpgsql security definer set search_path to 'public' as $f$
begin
  if not is_staff(auth.uid()) then raise exception 'Only the team can do this.' using errcode = '42501'; end if;
  update client_reviews set attention = jsonb_set(attention, array[_n::text], (attention->_n) || jsonb_build_object('done_at', case when _done then to_jsonb(now()) else 'null'::jsonb end, 'done_by', case when _done then to_jsonb(auth.uid()) else 'null'::jsonb end)) where id = _review and _n >= 0 and _n < jsonb_array_length(attention);
end $f$;

-- 4. What the evening check should look at: active clients, newest posts daily, older ones once a week.
create or replace function public.evening_posts() returns jsonb language sql stable security definer set search_path to 'public' as $f$
  with today as (select (now() at time zone 'Africa/Kampala')::date d),
  live as (select r.id, r.name from residents r where r.archived_at is null and r.lifecycle_status in ('active','renewal_due')),
  p as (select c.id, c.resident_id, c.title, c.content_type, c.posted_links, (c.posted_at at time zone 'Africa/Kampala')::date posted, row_number() over (partition by c.resident_id order by c.posted_at desc) n,
      (select max(x.on_date) from post_numbers x where x.content_id = c.id) last from content_items c join live on live.id = c.resident_id where c.posted_at is not null and coalesce(array_length(c.posted_links,1),0) > 0)
  select coalesce(jsonb_agg(jsonb_build_object('resident_id', l.id, 'client', l.name,
    'accounts', (select coalesce(jsonb_agg(jsonb_build_object('platform', a.platform, 'handle', a.handle)), '[]') from client_accounts a where a.resident_id = l.id and a.active),
    'last_review', (select jsonb_build_object('on', v.on_date, 'headline', v.headline, 'attention', v.attention) from client_reviews v where v.resident_id = l.id and v.on_date < (select d from today) order by v.on_date desc limit 1),
    'posts', (select coalesce(jsonb_agg(jsonb_build_object('content_id', p.id, 'title', p.title, 'type', p.content_type, 'posted', p.posted, 'links', to_jsonb(p.posted_links),
        'before', (select coalesce(jsonb_agg(to_jsonb(x) - 'id' - 'content_id' - 'captured_at'), '[]') from post_numbers x where x.content_id = p.id and x.on_date = p.last)) order by p.posted desc), '[]')
      from p, today where p.resident_id = l.id and p.n <= 30 and (p.last is null and p.n <= 8 or p.posted > d - 14 and p.n <= 8 or p.posted > d - 60 and p.last <= d - 7))) order by l.name), '[]') from live l
$f$;

-- 5. The evening check hands everything in here. It never changes a number the team typed.
create or replace function public.save_evening(_x jsonb) returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare c jsonb; q jsonb; k text; day date := coalesce((_x->>'day')::date, (now() at time zone 'Africa/Kampala')::date); rid uuid; cid uuid; nm text; h uuid; m jsonb; by_p jsonb; auto jsonb; pf text; np int := 0; nc int := 0; nr int := 0; todo int; t numeric; ok boolean; isnew boolean;
begin
  if auth.uid() is not null then raise exception 'Only the evening check can do this.' using errcode = '42501'; end if;
  if day > (now() at time zone 'Africa/Kampala')::date or day < (now() at time zone 'Africa/Kampala')::date - 7 then raise exception 'The day must be in the last week.'; end if;
  for c in select * from jsonb_array_elements(_x->'clients') loop
    rid := (c->>'resident_id')::uuid; select name into nm from residents where id = rid; if not found then raise exception 'Unknown client %', rid; end if;
    for q in select * from jsonb_array_elements(coalesce(c->'posts','[]')) loop
      cid := (q->>'content_id')::uuid; pf := q->>'platform';
      if not exists (select 1 from content_items where id = cid and resident_id = rid) then raise exception 'Post % is not from %', cid, nm; end if;
      if coalesce(pf,'') not in ('Instagram','TikTok','YouTube','Facebook','LinkedIn','X') then raise exception 'Unknown app %', pf; end if;
      insert into post_numbers(content_id, platform, on_date, views, likes, comments, shares, saves) values (cid, pf, day, (q->>'views')::bigint, (q->>'likes')::bigint, (q->>'comments')::bigint, (q->>'shares')::bigint, (q->>'saves')::bigint)
        on conflict (content_id, platform, on_date) do update set views = coalesce(excluded.views, post_numbers.views), likes = coalesce(excluded.likes, post_numbers.likes), comments = coalesce(excluded.comments, post_numbers.comments), shares = coalesce(excluded.shares, post_numbers.shares), saves = coalesce(excluded.saves, post_numbers.saves), captured_at = now();
      np := np + 1;
      -- Fill the boxes on the post itself, only the empty ones or ones filled here before.
      select coalesce(metrics,'{}') into m from content_items where id = cid for update;
      if m ? 'by_platform' or not exists (select 1 from jsonb_each_text(m) e where e.key <> 'note' and coalesce(btrim(e.value),'') <> '') then
        by_p := coalesce(m->'by_platform','{}'); auto := coalesce(m->'auto','{}');
        foreach k in array array['views','likes','comments','shares','saves'] loop
          if q->>k is not null and (coalesce(by_p#>>array[pf,k],'') = '' or by_p#>>array[pf,k] = auto#>>array[pf,k]) then
            by_p := jsonb_set(by_p, array[pf], coalesce(by_p->pf,'{}') || jsonb_build_object(k, q->>k)); auto := jsonb_set(auto, array[pf], coalesce(auto->pf,'{}') || jsonb_build_object(k, q->>k));
          end if;
          select sum((v.value->>k)::numeric) filter (where v.value->>k ~ '^[0-9]+$'), bool_and(coalesce(v.value->>k,'') ~ '^[0-9]*$') into t, ok from jsonb_each(by_p) v;
          if t is not null and ok then m := m || jsonb_build_object(k, t::text); end if;
        end loop;
        update content_items set metrics = m || jsonb_build_object('by_platform', by_p, 'auto', auto) where id = cid;
      end if;
    end loop;
    for q in select * from jsonb_array_elements(coalesce(c->'comments','[]')) loop
      if coalesce(btrim(q->>'body'),'') = '' then continue; end if;
      if not exists (select 1 from content_items where id = (q->>'content_id')::uuid and resident_id = rid) then raise exception 'A comment is on a post that is not from %', nm; end if;
      insert into post_comments(content_id, platform, author, body, kind, why, found_on) values ((q->>'content_id')::uuid, q->>'platform', left(coalesce(q->>'author',''),80), left(q->>'body',600), case when q->>'kind' in ('question','lead','complaint','praise','idea') then q->>'kind' else 'other' end, left(q->>'why',300), day) on conflict do nothing;
      if found then nc := nc + 1; end if;
    end loop;
    if coalesce(btrim(c->>'headline'),'') <> '' then
      select not exists (select 1 from client_reviews where resident_id = rid and on_date = day) into isnew;
      insert into client_reviews(resident_id, on_date, headline, working, not_working, attention, followers, missed)
        values (rid, day, left(c->>'headline',240), left(c->>'working',1200), left(c->>'not_working',1200), coalesce((select jsonb_agg(jsonb_build_object('what', left(a->>'what',200), 'why', left(a->>'why',400), 'content_id', a->>'content_id')) from (select a from jsonb_array_elements(coalesce(c->'attention','[]')) a limit 5) z), '[]'), coalesce(c->'followers','{}'), left(c->>'missed',400))
        on conflict (resident_id, on_date) do update set headline = excluded.headline, working = excluded.working, not_working = excluded.not_working, attention = excluded.attention, followers = client_reviews.followers || excluded.followers, missed = excluded.missed, updated_at = now();
      nr := nr + 1; todo := jsonb_array_length(coalesce(c->'attention','[]')); h := content_handler(rid);
      if isnew and todo > 0 and h is not null and exists (select 1 from auth.users where id = h) then
        perform staff_notify(h, 'tasks', 'client_review', nm || ': ' || least(todo,5) || case when todo = 1 then ' thing needs you' else ' things need you' end, c->>'headline', '/app/performance/' || rid, 'client-review:' || rid || ':' || day, false);
      end if;
    end if;
  end loop;
  return jsonb_build_object('numbers', np, 'new_comments', nc, 'reviews', nr);
end $f$;
revoke all on function public.set_no_contract(uuid,boolean), public.comment_handled(uuid,boolean), public.review_item_done(uuid,int,boolean), public.evening_posts(), public.save_evening(jsonb) from public, anon, authenticated;
grant execute on function public.set_no_contract(uuid,boolean), public.comment_handled(uuid,boolean), public.review_item_done(uuid,int,boolean) to authenticated;

-- 6. Tameem Effect is active, and the evening check knows his pages.
update public.residents set no_contract = true where id = '5a32f1c7-8c44-4ddc-989f-c5191218ee95';
select public.recompute_resident_lifecycle('5a32f1c7-8c44-4ddc-989f-c5191218ee95') where exists (select 1 from public.residents where id = '5a32f1c7-8c44-4ddc-989f-c5191218ee95');
insert into public.client_accounts(resident_id, platform, handle, active, sort)
  select r.id, v.p, v.h, true, v.s from public.residents r cross join (values ('Instagram','tameemeffect',1),('Instagram','tam_e.e.m',2),('TikTok','meem_kan',3)) v(p,h,s)
  where r.id = '5a32f1c7-8c44-4ddc-989f-c5191218ee95' and not exists (select 1 from public.client_accounts a where a.resident_id = r.id and a.platform = v.p and lower(ltrim(a.handle,'@')) = v.h);

-- 7. The first check, read from the public pages on 2 January 2027 at about 12:45.
do $f$
declare rid uuid := '7ab6a2bd-2f5c-460d-8269-743002c65b95'; c1 uuid; c2 uuid; c3 uuid; c4 uuid; c5 uuid;
begin
  if (now() at time zone 'Africa/Kampala')::date > date '2027-01-08' or exists (select 1 from client_reviews where resident_id = rid) then return; end if;
  select id into c1 from content_items where resident_id = rid and array_to_string(posted_links,' ') like '%Dhrq5VGtdbr%' limit 1;
  select id into c2 from content_items where resident_id = rid and array_to_string(posted_links,' ') like '%Dhk_ExfSsrp%' limit 1;
  select id into c3 from content_items where resident_id = rid and array_to_string(posted_links,' ') like '%Dhj2wc2tKjs%' limit 1;
  select id into c4 from content_items where resident_id = rid and array_to_string(posted_links,' ') like '%Dhcqwp2yIhn%' limit 1;
  select id into c5 from content_items where resident_id = rid and array_to_string(posted_links,' ') like '%DhkFfwpy1uz%' limit 1;
  if c1 is null or c2 is null or c3 is null or c4 is null or c5 is null then return; end if;
  perform save_evening(jsonb_build_object('day','2027-01-02','clients',jsonb_build_array(jsonb_build_object('resident_id',rid,
    'headline','The video with Tameem talking got 446 likes. The other late December posts checked got 8 to 37.',
    'working','A person speaking to the camera. Tameem''s New Year video has 239 likes on Instagram and 207 on TikTok, with 20 shares and 12 saves on TikTok. Coach B''s first episode is only hours old and already has 8 comments, 16 shares and 8 saves on TikTok.',
    'not_working','Posts with nobody talking. The New Year''s Eve video has 11 likes on Instagram and 26 on TikTok with no shares, the poster has 8 likes and the room video has 17. None of the three has a comment on Instagram.',
    'followers',jsonb_build_object('TikTok',917),
    'attention',jsonb_build_array(
      jsonb_build_object('what','Read and answer the 8 comments on Coach B, Episode 1 on TikTok','why','The caption asks people to register for Swim Club, so some of these may be sign-ups. TikTok hides comments from anyone not signed in, so they were not read here.','content_id',c1),
      jsonb_build_object('what','Put a person on camera in the next room video','why','The room video shows the room only and got 17 likes. Videos with someone talking do far better on this page.','content_id',c4)),
    'missed','Views are not public on either app. TikTok comments could not be read. The TikTok numbers of the room video and the poster were not checked.',
    'posts',jsonb_build_array(
      jsonb_build_object('content_id',c1,'platform','Instagram','likes',11,'comments',1), jsonb_build_object('content_id',c1,'platform','TikTok','likes',56,'comments',8,'saves',8,'shares',16),
      jsonb_build_object('content_id',c2,'platform','Instagram','likes',239,'comments',3), jsonb_build_object('content_id',c2,'platform','TikTok','likes',207,'comments',0,'saves',12,'shares',20),
      jsonb_build_object('content_id',c3,'platform','Instagram','likes',11,'comments',0), jsonb_build_object('content_id',c3,'platform','TikTok','likes',26,'comments',0,'saves',0,'shares',0),
      jsonb_build_object('content_id',c4,'platform','Instagram','likes',17,'comments',0), jsonb_build_object('content_id',c5,'platform','Instagram','likes',8,'comments',0))))));
end $f$;
notify pgrst, 'reload schema';

-- The answer you should see: two rows, both ready.
select 'Client performance' as part, case when to_regprocedure('public.save_evening(jsonb)') is not null and to_regclass('public.client_reviews') is not null and to_regclass('public.post_comments') is not null then 'ready' else 'MISSING' end as result
union all select 'Tameem Effect active, morning brief fixed', case when coalesce((select lifecycle_status = 'active' from public.residents where id = '5a32f1c7-8c44-4ddc-989f-c5191218ee95'), false) and pg_get_functiondef('public.run_staff_morning_brief()'::regprocedure) like '%brief''::text%' then 'ready' else 'MISSING' end;
