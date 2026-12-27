import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
/** True for founders once the database can send a post back or rename it. Until then nothing on screen offers it. */
export function useCanFix(): boolean {
  const { data } = useQuery({ queryKey: ["can-fix-posts"], staleTime: Infinity, retry: false, queryFn: async () => { const { data, error } = await supabase.rpc("can_fix_posts" as never); return !error && (data as unknown) === true; } });
  return data ?? false;
}
