import { useQuery } from "@tanstack/react-query";
import { useMyRoles } from "@/hooks/useMyRoles";
import { supabase } from "@/integrations/supabase/client";
/** True once the database can keep the evening check. Until then it stays out of the menu. */
export function useCanPerform(): boolean {
  const { userId } = useMyRoles();
  const { data } = useQuery({ queryKey: ["can-perform"], enabled: !!userId, staleTime: Infinity, retry: false, queryFn: async () => !(await supabase.from("client_reviews" as never).select("id").limit(1)).error });
  return data ?? false;
}
