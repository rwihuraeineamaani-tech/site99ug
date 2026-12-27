CREATE OR REPLACE FUNCTION public.personal_todo_occurs_on(_repeat text, _due date, _dom smallint, _d date)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT CASE
    WHEN _due IS NULL OR _d IS NULL OR _d < _due THEN false
    WHEN _d = _due THEN true
    WHEN _repeat = 'day' THEN true
    WHEN _repeat = 'weekdays' THEN EXTRACT(isodow FROM _d) < 6
    WHEN _repeat = 'week' THEN (_d - _due) % 7 = 0
    WHEN _repeat = 'month' THEN EXTRACT(day FROM _d)::int = LEAST(
      GREATEST(COALESCE(_dom::int, EXTRACT(day FROM _due)::int), 1),
      EXTRACT(day FROM (date_trunc('month', _d) + interval '1 month' - interval '1 day'))::int)
    ELSE false
  END
$$;

REVOKE ALL ON FUNCTION public.personal_todo_occurs_on(text, date, smallint, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.personal_todo_occurs_on(text, date, smallint, date) TO service_role;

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
    -- A snooze, or the one ring of a to-do that does not repeat.
    SELECT t.id, t.owner_user_id, t.title,
           CASE WHEN t.repeat = 'none' THEN
             COALESCE(t.snoozed_until,
               CASE WHEN t.due_date IS NOT NULL AND t.remind_minutes IS NOT NULL
                 THEN ((t.due_date::text || ' ' || COALESCE(t.due_time::text, '09:00'))::timestamp AT TIME ZONE t.timezone) - make_interval(mins => t.remind_minutes)
               END)
           ELSE t.snoozed_until END AS ring
    FROM public.personal_todos t
    WHERE t.done_at IS NULL
    UNION ALL
    -- Repeating: the latest occurrence whose ring time has passed, ticked or not.
    SELECT o.id, o.owner_user_id, o.title, o.ring
    FROM (
      SELECT DISTINCT ON (t.id) t.id, t.owner_user_id, t.title, c.ring
      FROM public.personal_todos t
      CROSS JOIN LATERAL (
        SELECT ((d::date::text || ' ' || COALESCE(t.due_time::text, '09:00'))::timestamp AT TIME ZONE t.timezone) - make_interval(mins => t.remind_minutes) AS ring
        FROM generate_series(_today - 2, _today + 2, interval '1 day') AS d
        WHERE public.personal_todo_occurs_on(t.repeat, t.due_date, t.repeat_dom, d::date)
      ) c
      WHERE t.done_at IS NULL AND t.repeat <> 'none' AND t.due_date IS NOT NULL AND t.remind_minutes IS NOT NULL
        AND c.ring <= _now AND (t.snoozed_until IS NULL OR c.ring > t.snoozed_until)
      ORDER BY t.id, c.ring DESC
    ) o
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
    WHERE t.done_at IS NULL
      AND (t.due_date = _today OR (t.repeat <> 'none' AND public.personal_todo_occurs_on(t.repeat, t.due_date, t.repeat_dom, _today)))
      AND COALESCE(p.morning_list_enabled, true)
    GROUP BY t.owner_user_id
    ON CONFLICT (event_key) DO NOTHING;
    GET DIAGNOSTICS _more = ROW_COUNT;
    _count := _count + _more;
  END IF;
  RETURN _count;
END $$;

REVOKE ALL ON FUNCTION public.prepare_personal_todo_reminders(timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_personal_todo_reminders(timestamptz) TO service_role;