CREATE TABLE public.personal_todos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL DEFAULT auth.uid(),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 140),
  note text CHECK (note IS NULL OR char_length(note) <= 2000),
  due_date date,
  due_time time,
  timezone text NOT NULL DEFAULT 'Africa/Kampala',
  remind_minutes integer CHECK (remind_minutes IS NULL OR remind_minutes IN (0, 10, 60, 1440)),
  repeat text NOT NULL DEFAULT 'none' CHECK (repeat IN ('none', 'day', 'weekdays', 'week', 'month')),
  repeat_dom smallint CHECK (repeat_dom IS NULL OR repeat_dom BETWEEN 1 AND 31),
  snoozed_until timestamptz,
  done_at timestamptz,
  source_ref text CHECK (source_ref IS NULL OR char_length(source_ref) <= 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT personal_todos_needs_day CHECK (due_date IS NOT NULL OR (remind_minutes IS NULL AND repeat = 'none'))
);

CREATE INDEX personal_todos_owner_idx ON public.personal_todos (owner_user_id, done_at, due_date);
CREATE INDEX personal_todos_open_due_idx ON public.personal_todos (due_date) WHERE done_at IS NULL;
CREATE INDEX personal_todos_snoozed_idx ON public.personal_todos (snoozed_until) WHERE done_at IS NULL AND snoozed_until IS NOT NULL;

REVOKE ALL ON public.personal_todos FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.personal_todos TO authenticated;
GRANT ALL ON public.personal_todos TO service_role;

ALTER TABLE public.personal_todos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff manage only their own to-dos" ON public.personal_todos
  FOR ALL TO authenticated
  USING (owner_user_id = auth.uid() AND public.is_staff(auth.uid()))
  WITH CHECK (owner_user_id = auth.uid() AND public.is_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.personal_todos_prepare()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  NEW.title := btrim(NEW.title);
  BEGIN
    PERFORM now() AT TIME ZONE NEW.timezone;
  EXCEPTION WHEN OTHERS THEN
    NEW.timezone := 'Africa/Kampala';
  END;
  IF NEW.repeat = 'month' AND NEW.due_date IS NOT NULL THEN
    NEW.repeat_dom := COALESCE(NEW.repeat_dom, EXTRACT(day FROM NEW.due_date)::smallint);
  ELSE
    NEW.repeat_dom := NULL;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    NEW.owner_user_id := OLD.owner_user_id;
    NEW.created_at := OLD.created_at;
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER personal_todos_prepare BEFORE INSERT OR UPDATE ON public.personal_todos
  FOR EACH ROW EXECUTE FUNCTION public.personal_todos_prepare();

-- First date in the repeat series that falls after both the current due date and _after.
CREATE OR REPLACE FUNCTION public.personal_todo_next_date(_repeat text, _due date, _dom integer, _after date)
RETURNS date LANGUAGE plpgsql IMMUTABLE SET search_path TO 'public' AS $$
DECLARE d date; m date; last_day integer; a date;
BEGIN
  IF _due IS NULL OR _repeat IS NULL OR _repeat = 'none' THEN RETURN NULL; END IF;
  a := GREATEST(COALESCE(_after, _due), _due);
  IF _repeat = 'day' THEN
    RETURN a + 1;
  ELSIF _repeat = 'weekdays' THEN
    d := a + 1;
    WHILE EXTRACT(isodow FROM d) IN (6, 7) LOOP d := d + 1; END LOOP;
    RETURN d;
  ELSIF _repeat = 'week' THEN
    RETURN _due + 7 * (((a - _due) / 7) + 1);
  ELSIF _repeat = 'month' THEN
    m := date_trunc('month', a)::date;
    LOOP
      last_day := EXTRACT(day FROM (m + interval '1 month' - interval '1 day'))::integer;
      d := m + (LEAST(GREATEST(COALESCE(_dom, EXTRACT(day FROM _due)::integer), 1), last_day) - 1);
      EXIT WHEN d > a;
      m := (m + interval '1 month')::date;
    END LOOP;
    RETURN d;
  END IF;
  RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION public.complete_personal_todo(_id uuid)
RETURNS public.personal_todos LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE t public.personal_todos; _today date := (now() AT TIME ZONE 'Africa/Kampala')::date;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE = '42501'; END IF;
  SELECT * INTO t FROM public.personal_todos WHERE id = _id AND owner_user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'That to-do no longer exists.' USING ERRCODE = '22004'; END IF;
  IF t.repeat = 'none' OR t.due_date IS NULL THEN
    UPDATE public.personal_todos SET done_at = COALESCE(done_at, now()), snoozed_until = NULL
      WHERE id = _id RETURNING * INTO t;
  ELSE
    UPDATE public.personal_todos
      SET due_date = public.personal_todo_next_date(t.repeat, t.due_date, t.repeat_dom::integer, _today),
          snoozed_until = NULL, done_at = NULL
      WHERE id = _id RETURNING * INTO t;
  END IF;
  RETURN t;
END $$;

CREATE OR REPLACE FUNCTION public.snooze_personal_todo(_id uuid, _until timestamptz)
RETURNS public.personal_todos LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE t public.personal_todos;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE = '42501'; END IF;
  IF _until IS NULL OR _until <= now() OR _until > now() + interval '366 days' THEN
    RAISE EXCEPTION 'Pick a time that is still to come.' USING ERRCODE = '22007';
  END IF;
  UPDATE public.personal_todos SET snoozed_until = _until
    WHERE id = _id AND owner_user_id = auth.uid() AND done_at IS NULL RETURNING * INTO t;
  IF NOT FOUND THEN RAISE EXCEPTION 'That to-do no longer exists.' USING ERRCODE = '22004'; END IF;
  RETURN t;
END $$;

REVOKE ALL ON FUNCTION public.complete_personal_todo(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.snooze_personal_todo(uuid, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_personal_todo(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.snooze_personal_todo(uuid, timestamptz) TO authenticated, service_role;

ALTER TABLE public.push_preferences ADD COLUMN IF NOT EXISTS morning_list_enabled boolean NOT NULL DEFAULT true;

CREATE OR REPLACE FUNCTION public.prepare_personal_todo_reminders(_now timestamptz DEFAULT now())
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _count integer := 0; _more integer := 0;
  _today date := (_now AT TIME ZONE 'Africa/Kampala')::date;
  _hour integer := EXTRACT(hour FROM _now AT TIME ZONE 'Africa/Kampala')::integer;
BEGIN
  INSERT INTO public.push_outbox(recipient_user_id, actor_user_id, category, event_type, entity_type, entity_id, title, body, path, event_key, available_at)
  SELECT r.owner_user_id, NULL, 'tasks', 'personal_todo', 'personal_todo', r.id, 'Reminder', left(r.title, 240), '/app/todo',
         'personal-todo:' || r.id::text || ':' || to_char(r.ring AT TIME ZONE 'UTC', 'YYYYMMDD"T"HH24MI'), r.ring
  FROM (
    SELECT t.id, t.owner_user_id, t.title,
           COALESCE(t.snoozed_until,
             CASE WHEN t.due_date IS NOT NULL AND t.remind_minutes IS NOT NULL
               THEN ((t.due_date::text || ' ' || COALESCE(t.due_time::text, '09:00'))::timestamp AT TIME ZONE t.timezone) - make_interval(mins => t.remind_minutes)
             END) AS ring
    FROM public.personal_todos t
    WHERE t.done_at IS NULL
  ) r
  WHERE r.ring IS NOT NULL AND r.ring <= _now AND r.ring > _now - interval '12 hours'
  ON CONFLICT (event_key) DO NOTHING;
  GET DIAGNOSTICS _count = ROW_COUNT;

  IF _hour IN (8, 9) THEN
    INSERT INTO public.push_outbox(recipient_user_id, actor_user_id, category, event_type, title, body, path, event_key, available_at)
    SELECT t.owner_user_id, NULL, 'tasks', 'personal_todo_morning', 'Your list for today',
           count(*)::text || CASE WHEN count(*) = 1 THEN ' to-do today' ELSE ' to-dos today' END,
           '/app/todo', 'personal-todo-morning:' || t.owner_user_id::text || ':' || _today::text, _now
    FROM public.personal_todos t
    LEFT JOIN public.push_preferences p ON p.user_id = t.owner_user_id
    WHERE t.done_at IS NULL AND t.due_date = _today AND COALESCE(p.morning_list_enabled, true)
    GROUP BY t.owner_user_id
    ON CONFLICT (event_key) DO NOTHING;
    GET DIAGNOSTICS _more = ROW_COUNT;
    _count := _count + _more;
  END IF;
  RETURN _count;
END $$;

REVOKE ALL ON FUNCTION public.prepare_personal_todo_reminders(timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_personal_todo_reminders(timestamptz) TO service_role;