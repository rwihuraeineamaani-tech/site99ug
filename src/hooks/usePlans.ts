import { useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useMyRoles } from "@/hooks/useMyRoles";
import { useShoots } from "@/hooks/useShoots";
import { loadPlans, type Plan } from "@/lib/plans";

/** True once the database can keep plans. Until then the page stays out of the menu. */
export function useCanPlan(): boolean {
  const { userId } = useMyRoles();
  const { data } = useQuery({ queryKey: ["can-plan"], enabled: !!userId, staleTime: Infinity, retry: false, queryFn: async () => !(await supabase.from("content_plans" as never).select("id").limit(1)).error });
  return data ?? false;
}
const WRITERS = ["admin", "founder", "managing_director", "creative_director", "creative", "strategist", "communications", "designer", "sales_head", "operations_manager"] as const;
const NONE: Plan[] = [];
/** Plans and boards with the posts and shoot days made from them. */
export function usePlans() {
  const s = useShoots(), qc = useQueryClient(), { has } = useMyRoles(), { refresh: again, st } = s;
  const q = useQuery({ queryKey: ["plans"], queryFn: loadPlans, enabled: !!st.userId, staleTime: 15_000, refetchOnWindowFocus: true });
  const refresh = useCallback(async () => { await Promise.all([qc.invalidateQueries({ queryKey: ["plans"] }), qc.invalidateQueries({ queryKey: ["plan-versions"] }), again()]); }, [qc, again]);
  return { s, st, plans: q.data ?? NONE, write: has(...WRITERS), signs: has("admin", "founder", "managing_director", "operations_manager", "communications", "client_relations"), loading: q.isLoading || s.loading, error: (q.error ?? s.error) as Error | null, refresh };
}
export type Plans = ReturnType<typeof usePlans>;
