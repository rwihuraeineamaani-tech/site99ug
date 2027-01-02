-- SITE 99 DATABASE UPDATE, part 7: files and contracts in chat. 28 December 2026
-- Paste all of this into Lovable: More, Cloud, SQL editor. Then press Run once. Safe to run again.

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
-- The answer you should see: Files in chat, ready.
select 'Files in chat' as part, case when exists (select 1 from storage.buckets where id = 'chat-files' and not public) and (select count(*) from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname in ('Chat members read chat files','Chat members add chat files','Senders delete their chat files')) = 3 and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'chat_messages' and column_name = 'files') then 'ready' else 'MISSING' end as result;
