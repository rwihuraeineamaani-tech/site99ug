CREATE OR REPLACE FUNCTION public.queue_access_request_push()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  BEGIN
    INSERT INTO public.push_outbox(recipient_user_id, actor_user_id, category, event_type, entity_type, entity_id, title, body, path, event_key)
    SELECT DISTINCT ur.user_id, NULL::uuid, 'communications', 'access_request', 'access_request', NEW.id,
           'New request from the website', left(NEW.brand || ', ' || NEW.name, 240), '/app/website-requests',
           'access-request:' || NEW.id::text || ':' || ur.user_id::text
    FROM public.user_roles ur
    WHERE ur.role IN ('founder', 'sales_head', 'operations_manager')
    ON CONFLICT (event_key) DO NOTHING;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'Website request alert failed: %', SQLERRM;
  END;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.queue_access_request_push() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS access_request_queue_push ON public.access_requests;
CREATE TRIGGER access_request_queue_push AFTER INSERT ON public.access_requests
  FOR EACH ROW EXECUTE FUNCTION public.queue_access_request_push();

CREATE POLICY "Leads team views access requests" ON public.access_requests
  FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['founder', 'sales_head', 'operations_manager']::public.app_role[]));

CREATE OR REPLACE FUNCTION public.queue_cash_request_push()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _recipient uuid; _actor uuid := auth.uid(); _first public.app_role;
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.status IS NOT DISTINCT FROM NEW.status THEN RETURN NEW; END IF;
  IF NEW.status = 'submitted' THEN
    -- With no Managing Director in the company, founders take the first look.
    _first := CASE WHEN EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'managing_director') THEN 'managing_director' ELSE 'founder' END::public.app_role;
    FOR _recipient IN SELECT DISTINCT ur.user_id FROM public.user_roles ur WHERE ur.role = _first AND ur.user_id <> NEW.requester LOOP
      PERFORM public.queue_push(_recipient,_actor,'finance','cash_request_submitted','cash_request',NEW.id,'Cash request waiting','A cash request needs review.','/app/finance/requests','cash:'||NEW.id::text||':submitted:'||_recipient::text);
    END LOOP;
  ELSIF NEW.status = 'md_approved' THEN
    FOR _recipient IN SELECT ur.user_id FROM public.user_roles ur WHERE ur.role = 'founder' AND ur.user_id <> NEW.requester LOOP
      PERFORM public.queue_push(_recipient,_actor,'finance','cash_request_founder_review','cash_request',NEW.id,'Founder approval waiting','A cash request needs final review.','/app/finance/requests','cash:'||NEW.id::text||':md:'||_recipient::text);
    END LOOP;
  ELSIF NEW.status IN ('approved','founder_approved','declined','rejected','paid') THEN
    PERFORM public.queue_push(NEW.requester,_actor,'finance','cash_request_decided','cash_request',NEW.id,'Cash request updated','Your cash request has been '||replace(NEW.status,'_',' ')||'.','/app/finance/requests','cash:'||NEW.id::text||':'||NEW.status||':'||NEW.requester::text);
  END IF;
  RETURN NEW;
END; $function$;