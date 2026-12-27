import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
/** True once the database can keep pictures. Until then nothing on screen offers to upload one, and Drive links work as before. */
export function useCanAddPictures(): boolean {
  const { data } = useQuery({ queryKey: ["can-add-pictures"], staleTime: Infinity, retry: false, queryFn: async () => { const { error } = await supabase.from("content_videos" as never).select("pages" as never).limit(1); return !error; } });
  return data ?? false;
}
