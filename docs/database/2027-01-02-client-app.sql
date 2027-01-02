-- SITE 99 DATABASE UPDATE: the new client app, and who sees what. 2 January 2027
-- PRESS PUBLISH IN LOVABLE FIRST. Then paste all of this into More, Cloud, SQL editor, and press Run once. Safe to run again.
-- It adds two tables and a few columns, and tightens what a client login can read. No post, file, invoice or comment is changed or deleted.

-- 1. What each client sees. No line here means the starting choice: no comments from people, no team names on posts, no history.
create table if not exists public.client_views (
  resident_id uuid primary key references public.residents(id) on delete cascade,
  hidden text[] not null default '{saying,names,history}',
  approval text not null default 'any' check (approval in ('any','all')),
  updated_by uuid, updated_at timestamptz not null default now()
);
alter table public.client_views enable row level security;
revoke all on public.client_views from anon, authenticated;
grant select on public.client_views to authenticated; grant all on public.client_views to service_role;
drop policy if exists "Team reads client views" on public.client_views;
create policy "Team reads client views" on public.client_views for select to authenticated using (public.is_staff(auth.uid()));

-- 2. Who on the client's side can do what.
alter table public.resident_users
  add column if not exists is_owner boolean not null default false,
  add column if not exists can_posts boolean not null default true,
  add column if not exists can_approve boolean not null default true,
  add column if not exists can_money boolean not null default true,
  add column if not exists alerts_off text[] not null default '{}';
-- The first person who got a login leads, unless somebody already does.
update public.resident_users u set is_owner = true
 where u.id = (select x.id from public.resident_users x where x.resident_id = u.resident_id order by x.accepted_at nulls last, x.invited_at nulls last, x.id limit 1)
   and not exists (select 1 from public.resident_users y where y.resident_id = u.resident_id and y.is_owner);

-- 3. One person's yes each, for clients where everybody must agree.
create table if not exists public.client_votes (
  content_id uuid not null references public.content_items(id) on delete cascade,
  user_id uuid not null, at timestamptz not null default now(), primary key (content_id, user_id)
);
alter table public.client_votes enable row level security;
revoke all on public.client_votes from anon, authenticated; grant all on public.client_votes to service_role;

-- 4. The one question every rule asks: may the person signed in see this part of this client?
create or replace function public.client_hidden(_resident uuid) returns text[] language sql stable security definer set search_path to 'public' as $f$
  select coalesce((select hidden from client_views where resident_id = _resident), '{saying,names,history}'::text[])
$f$;
create or replace function public.client_can(_resident uuid, _key text) returns boolean language sql stable security definer set search_path to 'public' as $f$
  select is_staff(auth.uid()) or (
    _resident is not null and _resident = my_resident_id(auth.uid()) and not (_key = any(client_hidden(_resident)))
    and coalesce((select case when _key = 'money' then can_money when _key = 'approve' then can_approve when _key in ('cal','results','saying','history','names','posts') then can_posts else true end
                    from resident_users where user_id = auth.uid() and resident_id = _resident limit 1), true))
$f$;
create or replace function public.client_of(_resident uuid) returns uuid language sql stable security definer set search_path to 'public' as $f$
  select case when is_staff(auth.uid()) then _resident else my_resident_id(auth.uid()) end
$f$;
revoke all on function public.client_hidden(uuid), public.client_can(uuid,text), public.client_of(uuid) from public, anon;
grant execute on function public.client_hidden(uuid), public.client_can(uuid,text), public.client_of(uuid) to authenticated, service_role;

create or replace function public.client_person_name(_u uuid, _email text) returns text language sql stable security definer set search_path to 'public' as $f$
  select coalesce((select nullif(btrim(raw_user_meta_data->>'display_name'),'') from auth.users where id = _u), initcap(split_part(regexp_replace(coalesce(_email,'Your team'), '[._]', ' ', 'g'), '@', 1)))
$f$;
revoke all on function public.client_person_name(uuid,text) from public, anon, authenticated;

-- 5. Everything the app needs to know about the client when it opens.
create or replace function public.client_app(_resident uuid default null) returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare r uuid := client_of(_resident); _staff boolean := is_staff(auth.uid());
begin
  if r is null then return null; end if;
  return (select jsonb_build_object('id', c.id, 'name', c.name, 'hidden', to_jsonb(client_hidden(r)), 'approves', coalesce(c.client_approves_content,false),
    'approval', coalesce((select approval from client_views where resident_id = r),'any'),
    'contact', case when client_can(r,'names') or client_can(r,'crew') then (select display_name from team_members where user_id = content_handler(r) limit 1) end,
    'me', (select jsonb_build_object('id', u.id, 'owner', u.is_owner, 'posts', u.can_posts, 'approve', u.can_approve, 'money', u.can_money, 'alerts_off', to_jsonb(u.alerts_off)) from resident_users u where u.user_id = auth.uid() and u.resident_id = r limit 1),
    'people', coalesce((select jsonb_agg(jsonb_build_object('id', u.id, 'name', client_person_name(u.user_id, u.email), 'owner', u.is_owner, 'posts', u.can_posts, 'approve', u.can_approve, 'money', u.can_money, 'joined', u.accepted_at is not null, 'me', u.user_id = auth.uid()) order by u.is_owner desc, u.invited_at)
      from resident_users u where u.resident_id = r), '[]'::jsonb)) from residents c where c.id = r);
end $f$;

-- 6. The posts, without anything we wrote for ourselves. Ideas nobody agreed yet stay out.
create or replace function public.client_posts(_resident uuid default null) returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare r uuid := client_of(_resident); h text[]; _names boolean; _res boolean; _gate boolean;
begin
  if r is null or not (client_can(r,'posts')) then return '[]'::jsonb; end if;
  h := client_hidden(r); _names := not 'names' = any(h); _res := not 'results' = any(h);
  select coalesce(client_approves_content,false) into _gate from residents where id = r;
  return coalesce((select jsonb_agg(
      (to_jsonb(c) - array['lead','shooter','editor','link','notes','sort','created_by','added_by','added_on','approved_by','approved_at','crew_notes','sent_direct','editor_done_at','founder_approved_at','edit_remarks','posted_slots','spontaneous','post_reminder_sent_at','cancelled_by','plan_id','project_id','posted_from','posted_to','edit_file_url','metrics','metrics_due_at','metrics_filled_at','updated_at'])
      || jsonb_build_object(
        'edit_file_url', case when s.seen then c.edit_file_url end,
        'metrics', case when _res then coalesce(c.metrics,'{}'::jsonb) - 'note' end,
        'file', case when s.seen then (select jsonb_build_object('id', v.id, 'path', v.path, 'pages', v.pages) from content_videos v where v.content_item_id = c.id and v.replaced_at is null and v.deleted_at is null order by v.version desc limit 1) end,
        'votes', coalesce((select jsonb_agg(client_person_name(u.user_id, u.email)) from client_votes w join resident_users u on u.user_id = w.user_id and u.resident_id = r where w.content_id = c.id), '[]'::jsonb),
        'i_voted', exists (select 1 from client_votes w where w.content_id = c.id and w.user_id = auth.uid()),
        'makers', case when _names then coalesce((select jsonb_agg(distinct jsonb_build_object('name', t.display_name, 'job', cc.role)) from content_crew cc join team_members t on t.user_id = cc.user_id where cc.content_id = c.id), '[]'::jsonb) else '[]'::jsonb end))
    from content_items c cross join lateral (select c.stage in ('Handover','Posted','Archived') or (c.stage = 'Review' and _gate) seen) s
    where c.resident_id = r and c.stage <> 'Idea' and c.stage <> 'Rejected' and not (c.stage = 'Archived' and c.posted_at is null)), '[]'::jsonb);
end $f$;

-- 7. What has happened to one post, in the client's words. Our remarks are never in it.
create or replace function public.client_history(_id uuid) returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare r uuid; out jsonb; _names boolean;
begin
  select resident_id into r from content_items where id = _id;
  if r is null or not client_can(r,'history') or 'history' = any(client_hidden(r)) or to_regclass('public.content_history') is null then return '[]'::jsonb; end if;
  _names := not 'names' = any(client_hidden(r));
  execute $q$ select coalesce(jsonb_agg(jsonb_build_object('at', h.at, 'who', case when h.kind = 'client' then client_person_name(h.actor, (select email from resident_users where user_id = h.actor limit 1)) when $2 and h.kind = 'staff' then coalesce((select display_name from team_members where user_id = h.actor limit 1),'Site 99') else 'Site 99' end, 'what', w.did) order by h.at desc, h.id desc), '[]'::jsonb)
    from content_history h cross join lateral (select case
      when h.what = 'stage' then case h.detail->>'to' when 'Shooting' then 'started filming' when 'Editing' then 'started editing' when 'Review' then 'finished it for checking' when 'Handover' then 'got it ready to post' when 'Posted' then 'posted it' end
      when h.what in ('video','file','new_cut') then 'uploaded the finished work' when h.what = 'caption' then case when h.kind = 'client' then 'changed the caption' else 'wrote the caption' end
      when h.what = 'client_approved' then 'said yes' when h.what = 'client_changes' then 'asked for changes' when h.what = 'for_client' then 'signed it off' when h.what = 'post_day' then 'set the posting day'
      when h.what = 'link_added' then 'added the link to the post' when h.what = 'cancelled' then 'cancelled it' when h.what = 'restored' then 'brought it back' end did) w
    where h.content_id = $1 and w.did is not null $q$ into out using _id, _names;
  return out;
end $f$;

-- 8. Comments people left on the posts that are worth reading. Only when the team switched them on.
create or replace function public.client_sayings(_resident uuid default null) returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare r uuid := client_of(_resident);
begin
  if r is null or not client_can(r,'saying') or 'saying' = any(client_hidden(r)) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(x) from (select p.id, p.body, p.platform, p.kind, p.found_on, p.handled_at is not null done, c.title from post_comments p join content_items c on c.id = p.content_id
    where c.resident_id = r and p.kind in ('question','lead','praise','idea') order by p.handled_at is not null, p.found_on desc limit 12) x), '[]'::jsonb);
end $f$;

-- 9. Plans and vision boards the team has shared. A draft is never shown.
create or replace function public.client_plans(_resident uuid default null) returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare r uuid := client_of(_resident);
begin
  if r is null or not client_can(r,'plans') or 'plans' = any(client_hidden(r)) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'kind', p.kind, 'title', p.title, 'starts_on', p.starts_on, 'ends_on', p.ends_on, 'status', p.status, 'version', v.version, 'note', v.note, 'files', coalesce(v.files,'[]'::jsonb), 'link', v.link) order by (p.ends_on < current_date), p.kind desc, p.starts_on)
    from content_plans p left join lateral (select * from content_plan_versions x where x.plan_id = p.id and x.version <= p.version order by x.version desc limit 1) v on true
    where p.resident_id = r and p.status <> 'draft' and p.archived_at is null), '[]'::jsonb);
end $f$;
create or replace function public.client_plan_file(_path text) returns boolean language sql stable security definer set search_path to 'public' as $f$
  select exists (select 1 from content_plan_versions v join content_plans p on p.id = v.plan_id where p.resident_id = my_resident_id(auth.uid()) and p.status <> 'draft' and p.archived_at is null and client_can(p.resident_id,'plans')
    and v.version = p.version and exists (select 1 from jsonb_array_elements(coalesce(v.files,'[]'::jsonb)) f where f->>'path' = _path))
$f$;
drop policy if exists "Clients read shared plan files" on storage.objects;
create policy "Clients read shared plan files" on storage.objects for select to authenticated using (bucket_id = 'plan-files' and public.client_plan_file(name));

create or replace function public.client_answer_plan(_id uuid, _yes boolean, _note text default null) returns void language plpgsql security definer set search_path to 'public' as $f$
declare p public.content_plans; h uuid;
begin
  select * into p from content_plans where id = _id;
  if p.id is null or is_staff(auth.uid()) or p.resident_id is distinct from my_resident_id(auth.uid()) or not client_can(p.resident_id,'plans') or not client_can(p.resident_id,'approve') or p.status = 'draft' then raise exception 'You cannot answer this plan' using errcode = '42501'; end if;
  if not _yes and coalesce(btrim(_note),'') = '' then raise exception 'Tell us what to change'; end if;
  update content_plans set status = case when _yes then 'approved' else 'changes' end, status_note = nullif(btrim(_note),''), status_at = now(),
    approved_version = case when _yes then version else approved_version end, approved_at = case when _yes then now() else approved_at end where id = _id;
  h := content_handler(p.resident_id);
  if h is not null then perform staff_notify(h, 'tasks', 'client_plan', left('Client ' || case when _yes then 'said yes to ' else 'wants changes to ' end || p.title, 120), coalesce(nullif(btrim(_note),''),'Open the plan to see it.'), '/app/plans/' || _id, 'cplan:' || _id || ':' || extract(epoch from now())::bigint); end if;
end $f$;

-- 10. What the client can change themselves.
create or replace function public.client_ask(_kind text, _text text, _path text default null) returns void language plpgsql security definer set search_path to 'public' as $f$
declare r uuid := my_resident_id(auth.uid()); h uuid; n text;
begin
  if r is null or is_staff(auth.uid()) then raise exception 'Only a client can ask' using errcode = '42501'; end if;
  if _kind not in ('move','person','paid') or coalesce(btrim(_text),'') = '' then raise exception 'Nothing to send'; end if;
  select name into n from residents where id = r; h := content_handler(r);
  if h is null then raise exception 'Your account has no contact yet. Please use the chat.'; end if;
  perform staff_notify(h, 'tasks', 'client_ask', left(n || case _kind when 'move' then ' asks to move a post' when 'person' then ' wants a login for someone' else ' says they have paid' end, 120), left(btrim(_text),240),
    case when _path like '/app/%' then _path else '/app/residents/' || r end, 'cask:' || _kind || ':' || md5(r::text || _text || current_date::text));
end $f$;
create or replace function public.client_need_ready(_id uuid, _on boolean) returns void language plpgsql security definer set search_path to 'public' as $f$
begin
  update shoot_day_client_needs n set status = case when _on then 'ready' else 'needed' end, updated_at = now() from shoot_days d
   where n.id = _id and d.id = n.shoot_day_id and n.visible_to_client and n.status in ('needed','ready') and d.resident_id = my_resident_id(auth.uid()) and not is_staff(auth.uid()) and client_can(d.resident_id,'shoots');
  if not found then raise exception 'You cannot change this' using errcode = '42501'; end if;
end $f$;
create or replace function public.client_person_set(_id uuid, _posts boolean, _approve boolean, _money boolean) returns void language plpgsql security definer set search_path to 'public' as $f$
begin
  update resident_users u set can_posts = _posts, can_approve = _approve and _posts, can_money = _money, updated_at = now()
   where u.id = _id and not u.is_owner and (is_leadership(auth.uid()) or exists (select 1 from resident_users o where o.user_id = auth.uid() and o.resident_id = u.resident_id and o.is_owner));
  if not found then raise exception 'Only the person who leads your account can change this' using errcode = '42501'; end if;
end $f$;
create or replace function public.client_rule_set(_rule text) returns void language plpgsql security definer set search_path to 'public' as $f$
declare r uuid := (select resident_id from resident_users where user_id = auth.uid() and is_owner limit 1);
begin
  if r is null or _rule not in ('any','all') then raise exception 'Only the person who leads your account can change this' using errcode = '42501'; end if;
  insert into client_views(resident_id, approval, updated_by) values (r, _rule, auth.uid()) on conflict (resident_id) do update set approval = excluded.approval, updated_by = excluded.updated_by, updated_at = now();
end $f$;
create or replace function public.client_alerts_set(_off text[]) returns void language sql security definer set search_path to 'public' as $f$
  update resident_users set alerts_off = coalesce((select array_agg(x) from unnest(_off) x where x in ('yes','live','shoot','month','money')),'{}'), updated_at = now() where user_id = auth.uid()
$f$;

-- 11. The team's switches. Founders, leadership and the people who look after clients.
create or replace function public.client_view_set(_resident uuid, _hidden text[], _approves boolean) returns void language plpgsql security definer set search_path to 'public' as $f$
begin
  if not (is_leadership(auth.uid()) or can_run_onboarding(auth.uid())) then raise exception 'You cannot change what clients see' using errcode = '42501'; end if;
  insert into client_views(resident_id, hidden, updated_by) values (_resident, coalesce((select array_agg(distinct x) from unnest(_hidden) x where x in ('cal','caption','results','saying','plans','shoots','ideas','money','files','names','crew','history')),'{}'), auth.uid())
    on conflict (resident_id) do update set hidden = excluded.hidden, updated_by = excluded.updated_by, updated_at = now();
  update residents set client_approves_content = _approves where id = _resident and client_approves_content is distinct from _approves;
end $f$;


-- 12. The client's answer. Same as before, plus: only people who may approve, captions only when allowed, and everybody's yes where that is the rule.
CREATE OR REPLACE FUNCTION public.client_review_content(_id uuid, _caption text, _collab_ok boolean, _rejected_tags text[], _decision text, _note text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _c public.content_items; _h uuid; _msg text; _gate boolean; _left int;
BEGIN
  SELECT * INTO _c FROM public.content_items WHERE id = _id;
  IF _c.id IS NULL OR _c.resident_id IS DISTINCT FROM public.my_resident_id(auth.uid()) THEN
    RAISE EXCEPTION 'This post is not on your account';
  END IF;
  IF NOT public.client_can(_c.resident_id, 'approve') OR NOT public.client_can(_c.resident_id, 'posts') THEN RAISE EXCEPTION 'You can look, but somebody else on your side answers'; END IF;
  IF _decision NOT IN ('pending','approved','changes') THEN RAISE EXCEPTION 'Unknown decision'; END IF;
  IF _decision = 'changes' AND coalesce(trim(_note), '') = '' THEN RAISE EXCEPTION 'Tell us what to change'; END IF;
  IF 'caption' = ANY(public.client_hidden(_c.resident_id)) THEN _caption := NULL; END IF;
  IF _decision = 'changes' THEN DELETE FROM public.client_votes WHERE content_id = _id; END IF;
  IF _decision = 'approved' AND (SELECT approval FROM public.client_views WHERE resident_id = _c.resident_id) = 'all' THEN
    INSERT INTO public.client_votes(content_id, user_id) VALUES (_id, auth.uid()) ON CONFLICT DO NOTHING;
    SELECT count(*) INTO _left FROM public.resident_users u WHERE u.resident_id = _c.resident_id AND u.user_id IS NOT NULL AND u.accepted_at IS NOT NULL AND u.can_approve AND u.can_posts
      AND NOT EXISTS (SELECT 1 FROM public.client_votes w WHERE w.content_id = _id AND w.user_id = u.user_id);
    IF _left > 0 THEN _decision := 'pending'; END IF;
  END IF;
  SELECT client_approves_content INTO _gate FROM public.residents WHERE id = _c.resident_id;
  IF coalesce(_gate,false) AND _c.stage = 'Review' AND _decision IN ('approved','changes') THEN
    PERFORM set_config('app.shoot_sync', 'on', true); PERFORM set_config('app.posted_fix', 'on', true); -- without this the client's yes was refused
  END IF;
  UPDATE public.content_items SET
    client_caption = CASE WHEN _caption IS NOT NULL AND _caption IS DISTINCT FROM coalesce(client_caption, caption_suggestions) THEN left(_caption, 4000) ELSE client_caption END,
    caption_edited_by_client_at = CASE WHEN _caption IS NOT NULL AND _caption IS DISTINCT FROM coalesce(client_caption, caption_suggestions) THEN now() ELSE caption_edited_by_client_at END,
    collab_status = CASE WHEN collab_handle IS NULL THEN collab_status WHEN _collab_ok IS NULL THEN collab_status WHEN _collab_ok THEN 'accepted' ELSE 'rejected' END,
    tags = coalesce((SELECT jsonb_agg(t || jsonb_build_object('status', CASE WHEN t->>'handle' = ANY(coalesce(_rejected_tags, '{}')) THEN 'rejected' ELSE 'accepted' END)) FROM jsonb_array_elements(tags) t), '[]'::jsonb),
    client_review_state = _decision,
    client_review_note = nullif(trim(_note), ''),
    client_reviewed_at = now(),
    stage = CASE WHEN coalesce(_gate,false) AND _c.stage = 'Review' AND _decision = 'approved' THEN 'Handover'
                 WHEN coalesce(_gate,false) AND _c.stage = 'Review' AND _decision = 'changes' THEN 'Editing'
                 ELSE stage END,
    founder_approved_at = CASE WHEN coalesce(_gate,false) AND _c.stage = 'Review' AND _decision = 'approved' THEN coalesce(founder_approved_at, now()) ELSE founder_approved_at END
  WHERE id = _id;
  PERFORM set_config('app.shoot_sync', 'off', true); PERFORM set_config('app.posted_fix', 'off', true);
  _h := public.content_handler(_c.resident_id);
  IF _h IS NOT NULL THEN
    _msg := CASE _decision WHEN 'approved' THEN 'approved' WHEN 'changes' THEN 'asked for changes on' ELSE 'updated' END;
    INSERT INTO public.push_outbox (recipient_user_id, actor_user_id, category, event_type, entity_type, entity_id, title, body, path, event_key)
    VALUES (_h, auth.uid(), 'tasks', 'client_review', 'content_item', _id,
      left('Client ' || _msg || ' a post', 120),
      left(_c.title || coalesce(': ' || nullif(trim(_note), ''), CASE WHEN _decision = 'approved' AND coalesce(_gate,false) THEN '. It is now with you in Handover.' ELSE '. Check caption, collab and tags before posting.' END), 240),
      '/app/post/' || _id, 'client-review:' || _id || ':' || extract(epoch FROM now())::bigint)
    ON CONFLICT (event_key) DO NOTHING;
  END IF;
END $function$;

-- Changed their mind: for ten minutes, while nobody has moved it on.
create or replace function public.client_undo(_id uuid) returns void language plpgsql security definer set search_path to 'public' as $f$
declare c public.content_items;
begin
  select * into c from content_items where id = _id;
  if c.id is null or is_staff(auth.uid()) or c.resident_id is distinct from my_resident_id(auth.uid()) or not client_can(c.resident_id,'approve') then raise exception 'This post is not on your account' using errcode = '42501'; end if;
  if c.posted_at is not null or c.client_reviewed_at is null or c.client_reviewed_at < now() - interval '10 minutes' or not ((c.stage = 'Handover' and c.client_review_state = 'approved') or (c.stage = 'Editing' and c.client_review_state = 'changes') or c.stage = 'Review') then raise exception 'It is too late to undo this. Tell us in the chat.'; end if;
  delete from client_votes where content_id = _id and user_id = auth.uid();
  perform set_config('app.shoot_sync','on',true); perform set_config('app.posted_fix','on',true);
  update content_items set stage = 'Review', client_review_state = 'pending', client_review_note = null, founder_approved_at = null where id = _id;
  perform set_config('app.shoot_sync','off',true); perform set_config('app.posted_fix','off',true);
end $f$;

-- 13. Alerts to clients: each person's own choice, no money alerts to people who may not see money, and no amount on the phone screen.
create or replace function public.notify_client(_resident uuid, _type text, _title text, _body text, _path text, _key text) returns void language plpgsql security definer set search_path to 'public' as $f$
declare u uuid; g text := case when _type in ('client_approval','post_cancelled') then 'yes' when _type in ('client_live','client_idea') then 'live' when _type like 'client_shoot%' then 'shoot' when _type = 'client_report' then 'month' when _type = 'client_invoice' then 'money' else '' end;
  k text := case g when 'yes' then 'approve' when 'live' then 'posts' when 'shoot' then 'shoots' when 'month' then 'results' when 'money' then 'money' else '' end;
begin
  if k <> '' and k = any(client_hidden(_resident)) then return; end if;
  for u in select user_id from resident_users where resident_id = _resident and user_id is not null and not (g <> '' and g = any(alerts_off))
             and case k when 'approve' then can_approve and can_posts when 'money' then can_money when 'posts' then can_posts when 'results' then can_posts else true end
           union select user_id from residents x where id = _resident and user_id is not null and not exists (select 1 from resident_users y where y.user_id = x.user_id and y.resident_id = _resident) loop
    perform public.staff_notify(u, 'approvals', _type, _title, _body, _path, _key || ':' || u::text, false);
  end loop;
end $f$;
create or replace function public.invoice_client_alert() returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin
  if new.resident_id is not null and new.direction = 'out' and new.status = 'sent' and (tg_op = 'INSERT' or old.status is distinct from 'sent') then
    perform public.notify_client(new.resident_id, 'client_invoice', 'You have a new invoice', 'Press to open it.', '/portal/money', 'cinv:' || new.id::text);
  end if;
  return new;
end $f$;
create or replace function public.content_live_alert() returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin
  if new.resident_id is not null and new.posted_at is not null and old.posted_at is null and new.posted_at > now() - interval '2 days' and new.source is distinct from 'client' then
    perform public.notify_client(new.resident_id, 'client_live', 'Your post is live', new.title, '/portal/post/' || new.id, 'clive:' || new.id::text);
  end if;
  return null;
exception when others then raise warning 'Live alert failed: %', sqlerrm; return null;
end $f$;
drop trigger if exists content_live_alert_trg on public.content_items;
create trigger content_live_alert_trg after update of posted_at on public.content_items for each row execute function public.content_live_alert();

-- 14. Shoot days: names and costs follow the switches.
create or replace function public.shoot_day_brief(_id uuid) returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare d public.shoot_days; _staff boolean := public.is_staff(auth.uid()); _out jsonb; _money boolean;
begin
  select * into d from public.shoot_days where id = _id;
  if d.id is null then raise exception 'Shoot day not found'; end if;
  if not _staff and (d.resident_id is distinct from public.my_resident_id(auth.uid()) or not client_can(d.resident_id,'shoots')) then raise exception 'Not allowed' using errcode = '42501'; end if;
  _money := _staff or client_can(d.resident_id,'money');
  select jsonb_build_object(
    'id', d.id, 'shoot_date', d.shoot_date, 'call_time', d.call_time, 'location', d.location, 'status', d.status, 'notes', d.notes,
    'client', (select name from public.residents where id = d.resident_id),
    'budget_ugx', case when _staff then d.budget_ugx end, 'budget_note', case when _staff then d.budget_note end,
    'items', coalesce((select jsonb_agg(jsonb_build_object('ref_no', c.ref_no, 'title', c.title, 'content_type', c.content_type, 'notes', c.notes, 'crew_notes', case when _staff then c.crew_notes end) order by c.ref_no)
              from public.shoot_day_items i join public.content_items c on c.id = i.content_id where i.shoot_day_id = d.id), '[]'::jsonb),
    'crew_count', (select count(distinct cc.user_id) from public.shoot_day_items i join public.content_crew cc on cc.content_id = i.content_id where i.shoot_day_id = d.id),
    'crew', case when _staff or client_can(d.resident_id,'crew') then coalesce((select jsonb_agg(distinct jsonb_build_object('name', coalesce(t.display_name, 'Site 99 crew'), 'role', cc.role))
              from public.shoot_day_items i join public.content_crew cc on cc.content_id = i.content_id left join public.team_members t on t.user_id = cc.user_id where i.shoot_day_id = d.id), '[]'::jsonb) else '[]'::jsonb end,
    'equipment', case when _staff then coalesce((select jsonb_agg(jsonb_build_object('name', e.name, 'qty', se.qty)) from public.shoot_day_equipment se join public.equipment e on e.id = se.equipment_id where se.shoot_day_id = d.id), '[]'::jsonb) else '[]'::jsonb end,
    'needs', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'item', n.item, 'qty', n.qty, 'unit_price_ugx', case when _money then n.unit_price_ugx else 0 end, 'payer', n.payer, 'status', n.status, 'note', n.note, 'visible_to_client', n.visible_to_client) order by n.created_at)
              from public.shoot_day_client_needs n where n.shoot_day_id = d.id and (_staff or n.visible_to_client)), '[]'::jsonb)
  ) into _out;
  return _out;
end $f$;

create or replace function public.content_client_alert() returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin
  if new.resident_id is not null and new.stage = 'Review' and old.stage is distinct from 'Review' and exists (select 1 from residents where id = new.resident_id and client_approves_content) then
    perform public.notify_client(new.resident_id, 'client_approval', 'A post needs your yes', new.title, '/portal/post/' || new.id, 'capprove:' || new.id::text || ':' || now()::date::text);
  end if;
  if new.source = 'client' and new.stage is distinct from old.stage and new.stage in ('Archived','Posted') then
    perform public.notify_client(new.resident_id, 'client_idea', 'Update on your idea', new.title || case when new.stage = 'Posted' then ' has been posted.' else ' was not taken forward.' end, '/portal/ideas', 'cideaupd:' || new.id::text || new.stage);
  end if;
  return new;
end $f$;
do $g$ declare f text; begin
  foreach f in array array['client_app(uuid)','client_posts(uuid)','client_history(uuid)','client_sayings(uuid)','client_plans(uuid)','client_plan_file(text)','client_answer_plan(uuid,boolean,text)','client_ask(text,text,text)','client_need_ready(uuid,boolean)','client_person_set(uuid,boolean,boolean,boolean)','client_rule_set(text)','client_alerts_set(text[])','client_undo(uuid)','client_view_set(uuid,text[],boolean)'] loop
    execute format('revoke all on function public.%s from public, anon', f); execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
end $g$;

-- 15. The locks. A client login reads posts through step 6 only, and the rest only where the switch is on.
alter policy "Portal users view own content" on public.content_items using (false);
alter policy "Portal users view own invoices" on public.invoices using (direction = 'out' and status not in ('draft','void') and resident_id = public.my_resident_id(auth.uid()) and public.client_can(resident_id,'money'));
alter policy "Portal users view own funds" on public.client_funds using (resident_id = public.my_resident_id(auth.uid()) and public.client_can(resident_id,'money'));
alter policy "Staff and the client can see the pot" on public.client_funds using (public.is_staff(auth.uid()) or (resident_id in (select id from public.residents where user_id = auth.uid()) and public.client_can(resident_id,'money')));
alter policy "Staff and the client can see spend" on public.shoot_spend using (public.is_staff(auth.uid()) or (resident_id = public.my_resident_id(auth.uid()) and public.client_can(resident_id,'money')));
alter policy "Portal users view own resident contracts" on public.resident_contracts using (resident_id = public.my_resident_id(auth.uid()) and public.client_can(resident_id,'money'));
alter policy "Portal users view own shoot days" on public.shoot_days using (resident_id = public.my_resident_id(auth.uid()) and public.client_can(resident_id,'shoots'));
alter policy "Clients read published reports" on public.client_reports using (published and public.is_my_resident(resident_id) and public.client_can(resident_id,'results'));
alter policy "Clients read own files" on public.client_files using (public.is_my_resident(resident_id) and public.client_can(resident_id,'files'));
alter policy "Portal users view own goals" on public.client_goals using (resident_id = public.my_resident_id(auth.uid()) and review_state = 'approved' and public.client_can(resident_id,'plans'));
alter policy "Portal users view own approved map" on public.strategy_maps using (resident_id = public.my_resident_id(auth.uid()) and review_state = 'approved' and public.client_can(resident_id,'plans'));

-- Our own remarks on a video are for the team. A client sees what their side wrote.
alter policy "See comments on those videos" on public.content_video_comments using ((from_client or public.is_staff(auth.uid())) and exists (select 1 from public.content_videos v where v.id = content_video_comments.video_id and public.can_see_content_video(v.content_item_id)));

select case when to_regclass('public.client_views') is not null and to_regclass('public.client_votes') is not null and exists (select 1 from pg_proc where proname = 'client_view_set')
  and (select qual from pg_policies where tablename = 'content_items' and policyname = 'Portal users view own content') = 'false' then 'ready' else 'not ready' end as client_app;
