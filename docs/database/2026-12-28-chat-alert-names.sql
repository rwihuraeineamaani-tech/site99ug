-- SITE 99 DATABASE UPDATE: chat alerts show the sender's name. 28 December 2026
-- Paste all of this into Lovable: More, Cloud, SQL editor. Then press Run once. Safe to run again.

-- Chat alerts on phones say who the message is from, instead of "New message".
-- Replaces one function that already exists. No message or alert already sent is changed.
create or replace function public.queue_chat_push() returns trigger language plpgsql security definer set search_path to 'public' as $function$
DECLARE _recipient uuid; _from text;
BEGIN
  -- A team member's name, or the client's name when a client writes.
  _from := coalesce(
    (select nullif(trim(tm.display_name), '') from public.team_members tm where tm.user_id = NEW.sender_id limit 1),
    (select nullif(trim(r.name), '') from public.residents r where r.id = public.my_resident_id(NEW.sender_id) limit 1),
    'Site 99');
  FOR _recipient IN SELECT user_id FROM public.chat_participants WHERE thread_id = NEW.thread_id AND user_id <> NEW.sender_id LOOP
    PERFORM public.queue_push(_recipient, NEW.sender_id, 'communications', 'chat_message', 'chat_message', NEW.id, _from, left(NEW.body,160), '/app/chat/'||NEW.thread_id::text, 'chat:'||NEW.id::text||':'||_recipient::text);
  END LOOP;
  RETURN NEW;
END; $function$;
-- The answer you should see: Chat alert names, ready.
select 'Chat alert names' as part, case when pg_get_functiondef('public.queue_chat_push'::regproc) not like '%New message%' then 'ready' else 'MISSING' end as result;
