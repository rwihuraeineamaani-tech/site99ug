import { supabase } from "@/integrations/supabase/client";
let waiting = 0;
/** Sends waiting phone alerts now, instead of at the next minute. Several in a row share one call. If it fails, the minute run still sends them. */
export const pushNow = () => { window.clearTimeout(waiting); waiting = window.setTimeout(() => { void supabase.functions.invoke("send-push", { body: {} }).catch(() => undefined); }, 250); };
