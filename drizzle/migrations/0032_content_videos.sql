-- Finished videos kept in the system until 30 days after posting, with comments at an exact second.
CREATE TABLE public.content_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_item_id uuid NOT NULL REFERENCES public.content_items(id) ON DELETE CASCADE,
  path text NOT NULL UNIQUE CHECK (char_length(path) <= 300),
  file_name text NOT NULL CHECK (char_length(file_name) BETWEEN 1 AND 200),
  size_bytes bigint NOT NULL CHECK (size_bytes > 0),
  version integer NOT NULL DEFAULT 1,
  uploaded_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  replaced_at timestamptz,
  deleted_at timestamptz
);
CREATE INDEX content_videos_item_idx ON public.content_videos (content_item_id, version DESC);

CREATE TABLE public.content_video_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id uuid NOT NULL REFERENCES public.content_videos(id) ON DELETE CASCADE,
  at_seconds numeric(8,1) NOT NULL DEFAULT 0 CHECK (at_seconds >= 0),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 1000),
  author_id uuid NOT NULL DEFAULT auth.uid(),
  from_client boolean NOT NULL DEFAULT false,
  done_at timestamptz,
  done_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX content_video_comments_video_idx ON public.content_video_comments (video_id, at_seconds);

-- Staff see every video. A client sees their own once it has passed the founder, or at Review when they approve content.
CREATE OR REPLACE FUNCTION public.can_see_content_video(_item uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public.is_staff(auth.uid()) OR EXISTS (
    SELECT 1 FROM public.content_items i JOIN public.residents r ON r.id = i.resident_id
    WHERE i.id = _item AND i.resident_id = public.my_resident_id(auth.uid())
      AND (i.stage IN ('Handover', 'Posted', 'Archived') OR (i.stage = 'Review' AND coalesce(r.client_approves_content, false)))
  )
$$;
CREATE OR REPLACE FUNCTION public.can_add_content_video(_item uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT EXISTS (SELECT 1 FROM public.content_items WHERE id = _item)
     AND (public.can_edit_content(auth.uid()) OR public.is_content_crew(auth.uid(), _item))
$$;
-- The item a stored file belongs to, from its folder name.
CREATE OR REPLACE FUNCTION public.content_video_item(_path text)
RETURNS uuid LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT CASE WHEN _path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[^/]+$' THEN split_part(_path, '/', 1)::uuid END
$$;
REVOKE ALL ON FUNCTION public.can_see_content_video(uuid), public.can_add_content_video(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_see_content_video(uuid), public.can_add_content_video(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.content_videos_prepare()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF public.content_video_item(NEW.path) IS DISTINCT FROM NEW.content_item_id THEN
    RAISE EXCEPTION 'That file does not belong to this post' USING ERRCODE = '22023';
  END IF;
  PERFORM 1 FROM public.content_items WHERE id = NEW.content_item_id FOR UPDATE;
  NEW.uploaded_by := coalesce(auth.uid(), NEW.uploaded_by); NEW.created_at := now(); NEW.replaced_at := NULL; NEW.deleted_at := NULL;
  NEW.version := 1 + coalesce((SELECT max(version) FROM public.content_videos WHERE content_item_id = NEW.content_item_id), 0);
  UPDATE public.content_videos SET replaced_at = now() WHERE content_item_id = NEW.content_item_id AND replaced_at IS NULL;
  RETURN NEW;
END $$;
CREATE TRIGGER content_videos_prepare BEFORE INSERT ON public.content_videos
  FOR EACH ROW EXECUTE FUNCTION public.content_videos_prepare();

CREATE OR REPLACE FUNCTION public.content_video_comments_prepare()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.author_id := auth.uid(); NEW.from_client := NOT public.is_staff(auth.uid());
    NEW.created_at := now(); NEW.done_at := NULL; NEW.done_by := NULL; NEW.body := btrim(NEW.body);
  ELSE
    -- Only the tick can change afterwards.
    NEW.id := OLD.id; NEW.video_id := OLD.video_id; NEW.at_seconds := OLD.at_seconds; NEW.body := OLD.body;
    NEW.author_id := OLD.author_id; NEW.from_client := OLD.from_client; NEW.created_at := OLD.created_at;
    NEW.done_by := CASE WHEN NEW.done_at IS NULL THEN NULL ELSE auth.uid() END;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER content_video_comments_prepare BEFORE INSERT OR UPDATE ON public.content_video_comments
  FOR EACH ROW EXECUTE FUNCTION public.content_video_comments_prepare();

-- One alert an hour per video to the client's handler, never one per comment.
CREATE OR REPLACE FUNCTION public.content_video_comment_alert()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE i public.content_items; h uuid;
BEGIN
  IF NOT NEW.from_client THEN RETURN NEW; END IF;
  BEGIN
    SELECT c.* INTO i FROM public.content_items c JOIN public.content_videos v ON v.content_item_id = c.id WHERE v.id = NEW.video_id;
    h := public.content_handler(i.resident_id);
    IF h IS NOT NULL THEN
      PERFORM public.staff_notify(h, 'tasks', 'video_comment', 'A client commented on a video', i.title, '/app/post/' || i.id,
        'video-comment:' || NEW.video_id || ':' || to_char(now(), 'YYYYMMDDHH24'), false);
    END IF;
  EXCEPTION WHEN OTHERS THEN RAISE WARNING 'Video comment alert failed: %', SQLERRM;
  END;
  RETURN NEW;
END $$;
CREATE TRIGGER content_video_comment_alert AFTER INSERT ON public.content_video_comments
  FOR EACH ROW EXECUTE FUNCTION public.content_video_comment_alert();
REVOKE ALL ON FUNCTION public.content_videos_prepare(), public.content_video_comments_prepare(), public.content_video_comment_alert() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON public.content_videos, public.content_video_comments FROM anon, authenticated;
GRANT SELECT, INSERT ON public.content_videos TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.content_video_comments TO authenticated;
GRANT ALL ON public.content_videos, public.content_video_comments TO service_role;
ALTER TABLE public.content_videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_video_comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "See videos you may review" ON public.content_videos FOR SELECT TO authenticated USING (public.can_see_content_video(content_item_id));
CREATE POLICY "Content team adds videos" ON public.content_videos FOR INSERT TO authenticated WITH CHECK (public.can_add_content_video(content_item_id));
CREATE POLICY "See comments on those videos" ON public.content_video_comments FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.content_videos v WHERE v.id = video_id AND public.can_see_content_video(v.content_item_id)));
CREATE POLICY "Comment on those videos" ON public.content_video_comments FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.content_videos v WHERE v.id = video_id AND v.deleted_at IS NULL AND public.can_see_content_video(v.content_item_id)));
CREATE POLICY "Staff tick comments off" ON public.content_video_comments FOR UPDATE TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('content-videos', 'content-videos', false, 2147483648, ARRAY['video/mp4', 'video/quicktime', 'video/webm', 'video/x-m4v'])
ON CONFLICT (id) DO NOTHING;
CREATE POLICY "Content videos: team uploads" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'content-videos' AND public.can_add_content_video(public.content_video_item(name)));
CREATE POLICY "Content videos: watch and download" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'content-videos' AND public.can_see_content_video(public.content_video_item(name)));

-- What the nightly clean-up may delete: 30 days after posting, after being replaced, or after the post was cancelled.
CREATE OR REPLACE FUNCTION public.due_content_videos(_now timestamptz DEFAULT now())
RETURNS TABLE(id uuid, path text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT v.id, v.path FROM public.content_videos v JOIN public.content_items i ON i.id = v.content_item_id
  WHERE v.deleted_at IS NULL
    AND (i.posted_at < _now - interval '30 days' OR v.replaced_at < _now - interval '30 days' OR i.cancelled_at < _now - interval '30 days')
    AND v.created_at < _now - interval '1 day'
  ORDER BY v.created_at LIMIT 200
$$;
REVOKE ALL ON FUNCTION public.due_content_videos(timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.due_content_videos(timestamptz) TO service_role;

-- These send alerts and are only for the database itself. They were open to anyone.
REVOKE ALL ON FUNCTION public.notify_client(uuid, text, text, text, text, text), public.notify_resident_handler(uuid, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.notify_client(uuid, text, text, text, text, text), public.notify_resident_handler(uuid, text, text, text, text, text) TO service_role;
