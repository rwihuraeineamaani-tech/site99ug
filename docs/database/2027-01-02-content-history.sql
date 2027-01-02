-- SITE 99 DATABASE UPDATE: the full history of every post. 2 January 2027
-- Paste all of this into Lovable: More, Cloud, SQL editor. Then press Run once. Safe to run again.
-- It only adds things. No post, file, comment or date you already have is changed.

-- 1. Where the history is kept. The system writes it. Nobody can edit or delete a line.
create table if not exists public.content_history (
  id bigint generated always as identity primary key,
  content_id uuid not null references public.content_items(id) on delete cascade,
  at timestamptz not null default now(),
  actor uuid,
  kind text not null default 'staff' check (kind in ('staff','client','system','unknown')),
  what text not null,
  note text,
  detail jsonb not null default '{}'::jsonb,
  old boolean not null default false
);
create index if not exists content_history_post on public.content_history (content_id, at desc, id desc);
alter table public.content_history enable row level security;
revoke all on public.content_history from anon, authenticated;
grant select on public.content_history to authenticated;
grant all on public.content_history to service_role;
drop policy if exists "Team reads content history" on public.content_history;
create policy "Team reads content history" on public.content_history for select to authenticated using (public.can_view_content(auth.uid()));

create or replace function public.log_content(_content uuid, _what text, _note text default null, _detail jsonb default '{}'::jsonb) returns void language plpgsql security definer set search_path to 'public' as $f$
begin
  insert into content_history(content_id, actor, kind, what, note, detail, at)
  select _content, auth.uid(), case when auth.uid() is null then 'system' when is_staff(auth.uid()) then 'staff' else 'client' end, _what, left(nullif(btrim(_note),''),1000), jsonb_strip_nulls(coalesce(_detail,'{}')), clock_timestamp()
  where exists (select 1 from content_items where id = _content);
end $f$;
revoke all on function public.log_content(uuid,text,text,jsonb) from public, anon, authenticated;

-- 2. The post itself. If writing history ever fails, the person's own change still goes through.
create or replace function public.content_history_post() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare l text; was text[]; now_ text[]; client_did boolean; answered boolean;
begin
  begin
    if tg_op = 'INSERT' then perform log_content(new.id, 'added', null, jsonb_build_object('spontaneous', nullif(new.spontaneous,false))); return null; end if;
    client_did := auth.uid() is not null and not is_staff(auth.uid());
    answered := new.client_review_state is distinct from old.client_review_state and new.client_review_state in ('approved','changes');
    if new.title is distinct from old.title or new.content_type is distinct from old.content_type then
      perform log_content(new.id, 'renamed', null, jsonb_build_object('title', case when new.title is distinct from old.title then new.title end, 'was', case when new.title is distinct from old.title then old.title end, 'type', case when new.content_type is distinct from old.content_type then new.content_type end)); end if;
    if new.notes is distinct from old.notes or new.link is distinct from old.link then perform log_content(new.id, 'brief', case when new.notes is distinct from old.notes then new.notes end, jsonb_build_object('link', case when new.link is distinct from old.link then new.link end)); end if;
    if new.edit_file_url is distinct from old.edit_file_url then perform log_content(new.id, case when new.edit_file_url is null then 'drive_removed' else 'drive_link' end, null, jsonb_build_object('url', new.edit_file_url)); end if;
    if new.caption_suggestions is distinct from old.caption_suggestions then perform log_content(new.id, 'caption', new.caption_suggestions, jsonb_build_object('first', case when coalesce(btrim(old.caption_suggestions),'') = '' then true end)); end if;
    if new.client_caption is distinct from old.client_caption then perform log_content(new.id, 'caption', new.client_caption, jsonb_build_object('final', true)); end if;
    if new.tags is distinct from old.tags or new.collab_handle is distinct from old.collab_handle then
      if (select coalesce(array_agg(t->>'handle' order by t->>'handle'),'{}') from jsonb_array_elements(coalesce(new.tags,'[]')) t) is distinct from (select coalesce(array_agg(t->>'handle' order by t->>'handle'),'{}') from jsonb_array_elements(coalesce(old.tags,'[]')) t) or new.collab_handle is distinct from old.collab_handle then
        perform log_content(new.id, 'tags', concat_ws(', ', new.collab_handle, (select string_agg(t->>'handle', ', ') from jsonb_array_elements(coalesce(new.tags,'[]')) t))); end if; end if;
    if new.platforms is distinct from old.platforms then perform log_content(new.id, 'apps', array_to_string(new.platforms, ', ')); end if;
    if new.stage is not distinct from old.stage and (new.planned_at is distinct from old.planned_at or new.scheduled_post_at is distinct from old.scheduled_post_at) then
      perform log_content(new.id, 'post_day', null, jsonb_build_object('day', coalesce((new.scheduled_post_at at time zone 'Africa/Kampala')::date, new.planned_at), 'time', to_char(new.scheduled_post_at at time zone 'Africa/Kampala','HH24:MI'))); end if;
    -- Comments typed on the post itself.
    if new.edit_remarks is distinct from old.edit_remarks then
      was := string_to_array(coalesce(old.edit_remarks,''), E'\n'); now_ := string_to_array(coalesce(new.edit_remarks,''), E'\n');
      foreach l in array now_ loop
        if btrim(l) = '' or l = any(was) then continue; end if;
        if l like '[x] %' and ('[ ] ' || substr(l,5)) = any(was) then perform log_content(new.id, 'comment_done', regexp_replace(substr(l,5), ' \([^()]*\)$', ''));
        elsif l like '[ ] %' and ('[x] ' || substr(l,5)) = any(was) then perform log_content(new.id, 'comment_open', regexp_replace(substr(l,5), ' \([^()]*\)$', ''));
        else perform log_content(new.id, 'comment', regexp_replace(regexp_replace(l, '^\[[ x]\] ', ''), ' \([^()]*\)$', '')); end if;
      end loop;
    end if;
    if answered then perform log_content(new.id, case when client_did then 'client_' || new.client_review_state when new.client_review_state = 'approved' then 'for_client' else 'client_changes' end, new.client_review_note);
    elsif client_did and new.collab_status is distinct from old.collab_status then perform log_content(new.id, 'client_collab', new.collab_status); end if;
    if new.posted_links is distinct from old.posted_links then
      foreach l in array coalesce(new.posted_links,'{}') loop if not l = any(coalesce(old.posted_links,'{}')) then perform log_content(new.id, 'link_added', l); end if; end loop;
      foreach l in array coalesce(old.posted_links,'{}') loop if not l = any(coalesce(new.posted_links,'{}')) then perform log_content(new.id, 'link_removed', l); end if; end loop;
    end if;
    if new.cancelled_at is not null and old.cancelled_at is null then perform log_content(new.id, 'cancelled', new.cancelled_reason);
    elsif new.cancelled_at is null and old.cancelled_at is not null then perform log_content(new.id, 'restored'); end if;
    if new.stage is distinct from old.stage and not answered then
      perform log_content(new.id, 'stage', case when new.stage = 'Posted' then array_to_string(new.platforms, ', ') end, jsonb_build_object('from', old.stage, 'to', new.stage, 'day', case when new.stage = 'Posted' then (new.posted_at at time zone 'Africa/Kampala')::date end)); end if;
    if new.stage is not distinct from old.stage and new.posted_at is distinct from old.posted_at and old.posted_at is not null then perform log_content(new.id, 'posted_day', null, jsonb_build_object('day', (new.posted_at at time zone 'Africa/Kampala')::date, 'was', (old.posted_at at time zone 'Africa/Kampala')::date)); end if;
    if auth.uid() is not null and new.metrics is distinct from old.metrics then perform log_content(new.id, 'numbers', new.metrics->>'note', jsonb_build_object('views', new.metrics->>'views', 'likes', new.metrics->>'likes', 'comments', new.metrics->>'comments')); end if;
  exception when others then raise warning 'Content history failed: %', sqlerrm; end;
  return null;
end $f$;
drop trigger if exists content_history_post_trg on public.content_items;
create trigger content_history_post_trg after insert or update on public.content_items for each row execute function public.content_history_post();

-- 3. The team, the files, the comments on the video and the shoot day.
create or replace function public.content_history_parts() returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) else '{}' end; n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) else '{}' end; r jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end; c uuid; v int; d date;
begin
  begin
    if tg_table_name = 'content_crew' then
      c := (r->>'content_id')::uuid;
      if tg_op = 'INSERT' then perform log_content(c, 'crew_on', null, jsonb_build_object('user', r->>'user_id', 'role', r->>'role', 'due', r->>'due_at'));
      elsif tg_op = 'DELETE' then perform log_content(c, 'crew_off', null, jsonb_build_object('user', r->>'user_id', 'role', r->>'role'));
      elsif o->>'user_id' is distinct from n->>'user_id' or o->>'role' is distinct from n->>'role' then perform log_content(c, 'crew_changed', null, jsonb_build_object('user', n->>'user_id', 'role', n->>'role', 'was_user', o->>'user_id', 'was_role', o->>'role'));
      elsif o->'due_at' is distinct from n->'due_at' then perform log_content(c, 'crew_due', null, jsonb_build_object('user', n->>'user_id', 'role', n->>'role', 'due', n->>'due_at')); end if;
    elsif tg_table_name = 'content_videos' then
      c := (r->>'content_item_id')::uuid;
      if tg_op = 'INSERT' then perform log_content(c, 'uploaded', r->>'file_name', jsonb_build_object('version', r->'version', 'size', r->'size_bytes', 'files', case when jsonb_typeof(r->'pages') = 'array' then jsonb_array_length(r->'pages') + 1 end));
      elsif tg_op = 'UPDATE' and o->>'deleted_at' is null and n->>'deleted_at' is not null then perform log_content(c, 'file_deleted', r->>'file_name', jsonb_build_object('version', r->'version')); end if;
    elsif tg_table_name = 'content_video_comments' then
      select content_item_id, version into c, v from content_videos where id = (r->>'video_id')::uuid;
      if c is null then return null; end if;
      if tg_op = 'INSERT' then perform log_content(c, 'comment', r->>'body', jsonb_build_object('second', r->'at_seconds', 'version', v));
      elsif tg_op = 'DELETE' then perform log_content(c, 'comment_removed', r->>'body', jsonb_build_object('second', r->'at_seconds', 'version', v));
      elsif (o->>'done_at' is null) <> (n->>'done_at' is null) then perform log_content(c, case when n->>'done_at' is null then 'comment_open' else 'comment_done' end, r->>'body', jsonb_build_object('second', r->'at_seconds', 'version', v)); end if;
    elsif tg_table_name = 'shoot_day_items' then
      c := (r->>'content_id')::uuid; select shoot_date into d from shoot_days where id = (r->>'shoot_day_id')::uuid;
      if tg_op = 'INSERT' then perform log_content(c, 'shoot_on', null, jsonb_build_object('day', d, 'shoot', r->>'shoot_day_id'));
      elsif tg_op = 'DELETE' then perform log_content(c, 'shoot_off', null, jsonb_build_object('day', d));
      elsif o->>'outcome' is distinct from n->>'outcome' then perform log_content(c, 'shoot_outcome', n->>'outcome_note', jsonb_build_object('outcome', n->>'outcome', 'day', d)); end if;
    end if;
  exception when others then raise warning 'Content history failed: %', sqlerrm; end;
  return null;
end $f$;
drop trigger if exists content_history_crew on public.content_crew; create trigger content_history_crew after insert or update or delete on public.content_crew for each row execute function public.content_history_parts();
drop trigger if exists content_history_video on public.content_videos; create trigger content_history_video after insert or update on public.content_videos for each row execute function public.content_history_parts();
drop trigger if exists content_history_comment on public.content_video_comments; create trigger content_history_comment after insert or update or delete on public.content_video_comments for each row execute function public.content_history_parts();
drop trigger if exists content_history_shoot on public.shoot_day_items; create trigger content_history_shoot after insert or update or delete on public.shoot_day_items for each row execute function public.content_history_parts();

-- 4. Things that leave no mark in the database: copying the caption, saving the file, copying the link.
create or replace function public.note_content_use(_id uuid, _what text) returns void language plpgsql security definer set search_path to 'public' as $f$
begin
  if _what not in ('caption_copied','file_saved','link_copied') then raise exception 'Unknown action.'; end if;
  if auth.uid() is null or not (can_view_content(auth.uid()) or exists (select 1 from content_items where id = _id and resident_id = my_resident_id(auth.uid()))) then raise exception 'This post is not yours to see.' using errcode = '42501'; end if;
  -- Pressing the button twice is one line, not two.
  if exists (select 1 from content_history where content_id = _id and actor = auth.uid() and what = _what and at > now() - interval '10 minutes') then return; end if;
  perform log_content(_id, _what);
end $f$;
revoke all on function public.note_content_use(uuid,text) from public, anon;
grant execute on function public.note_content_use(uuid,text) to authenticated;

-- 5. A deleted post takes its history with it, so who deleted it is kept in the activity trail.
create or replace function public.content_deleted_note() returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin
  begin insert into activity_log(actor_id, actor_kind, area, action, summary, entity_type, entity_id) values (auth.uid(), 'staff', 'content', 'post_deleted', 'Deleted the post "' || old.title || '"', 'content_item', old.id);
  exception when others then raise warning 'Content history failed: %', sqlerrm; end;
  return null;
end $f$;
drop trigger if exists content_deleted_note_trg on public.content_items;
create trigger content_deleted_note_trg after delete on public.content_items for each row execute function public.content_deleted_note();

-- 6. What the system already knew about older posts. Where a name was never saved it stays empty. Runs once.
do $f$
begin
  if exists (select 1 from content_history where old) then return; end if;
  insert into content_history(content_id, at, actor, kind, what, note, detail, old)
  select id, at, actor, case when actor is null then 'unknown' when is_client then 'client' else 'staff' end, what, left(nullif(btrim(note),''),1000), jsonb_strip_nulls(detail), true from (
    select c.id, c.created_at at, coalesce(c.added_by, c.created_by) actor, false is_client, 'added'::text what, null::text note, '{}'::jsonb detail from content_items c
    union all select c.id, c.approved_at, c.approved_by, false, 'stage', null, jsonb_build_object('from','Idea','to','Approved') from content_items c where c.approved_at > c.created_at + interval '5 seconds'
    union all select v.content_item_id, v.created_at, v.uploaded_by, false, 'uploaded', v.file_name, jsonb_build_object('version', v.version, 'size', v.size_bytes) from content_videos v
    union all select v.content_item_id, x.created_at, x.author_id, x.from_client, 'comment', x.body, jsonb_build_object('second', x.at_seconds, 'version', v.version) from content_video_comments x join content_videos v on v.id = x.video_id
    union all select v.content_item_id, x.done_at, x.done_by, false, 'comment_done', x.body, jsonb_build_object('second', x.at_seconds, 'version', v.version) from content_video_comments x join content_videos v on v.id = x.video_id where x.done_at is not null
    union all select c.id, c.editor_done_at, null, false, 'stage', null, jsonb_build_object('from','Editing','to','Review') from content_items c where c.editor_done_at is not null
    union all select i.entity_id, d.created_at, d.actor_id, false, 'stage', d.note, jsonb_build_object('from','Review','to','Handover') from approval_decisions d join approval_instances i on i.id = d.instance_id where i.entity_type = 'content_item' and d.decision = 'approved' and i.context->>'submitted_stage' = 'Review' and exists (select 1 from content_items c where c.id = i.entity_id)
    union all select c.id, c.founder_approved_at, null, false, 'stage', null, jsonb_build_object('from','Review','to','Handover') from content_items c where c.founder_approved_at is not null and not (c.client_review_state = 'approved' and c.client_reviewed_at = c.founder_approved_at) and not exists (select 1 from approval_decisions d join approval_instances i on i.id = d.instance_id where i.entity_type = 'content_item' and i.entity_id = c.id and d.decision = 'approved' and i.context->>'submitted_stage' = 'Review')
    union all select c.id, c.client_reviewed_at, null, false, case when exists (select 1 from activity_log a where a.entity_id = c.id and a.action = 'client_approval_override') then 'for_client' else 'client_' || c.client_review_state end, c.client_review_note, '{}' from content_items c where c.client_reviewed_at is not null and c.client_review_state in ('approved','changes')
    union all select c.id, c.posted_at, null, false, 'stage', array_to_string(c.platforms, ', '), jsonb_build_object('from','Handover','to','Posted','day',(c.posted_at at time zone 'Africa/Kampala')::date) from content_items c where c.posted_at is not null
    union all select c.id, c.posted_at, null, false, 'link_added', l, '{}' from content_items c cross join unnest(c.posted_links) l where c.posted_at is not null
    union all select c.id, c.metrics_filled_at, null, false, 'numbers', c.metrics->>'note', jsonb_build_object('views', c.metrics->>'views', 'likes', c.metrics->>'likes', 'comments', c.metrics->>'comments') from content_items c where c.metrics_filled_at is not null
    union all select c.id, c.cancelled_at, c.cancelled_by, false, 'cancelled', c.cancelled_reason, '{}' from content_items c where c.cancelled_at is not null
    union all select s.content_id, s.outcome_at, s.outcome_by, false, 'shoot_outcome', s.outcome_note, jsonb_build_object('outcome', s.outcome, 'day', (select shoot_date from shoot_days where id = s.shoot_day_id)) from shoot_day_items s where s.outcome_at is not null
    union all select a.entity_id, a.created_at, a.actor_id, false, 'team_changed', null, '{}' from activity_log a where a.action = 'team_changed' and exists (select 1 from content_items c where c.id = a.entity_id)
  ) q where at is not null order by at;
end $f$;
notify pgrst, 'reload schema';

-- The answer you should see: Content history, ready.
select 'Content history' as part, case when (select count(*) from pg_trigger where not tgisinternal and tgname in ('content_history_post_trg','content_history_crew','content_history_video','content_history_comment','content_history_shoot','content_deleted_note_trg')) = 6
  and to_regprocedure('public.note_content_use(uuid,text)') is not null and (exists (select 1 from public.content_history) or not exists (select 1 from public.content_items)) then 'ready' else 'MISSING' end as result;
