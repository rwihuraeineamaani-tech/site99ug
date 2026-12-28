import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
/** True once the database can keep chat files. Until then the button to add one stays hidden. */
export function useCanShareFiles(): boolean {
  const { data } = useQuery({ queryKey: ["can-share-files"], staleTime: Infinity, retry: false, queryFn: async () => !(await supabase.from("chat_messages").select("files" as never).limit(1)).error });
  return data ?? false;
}
