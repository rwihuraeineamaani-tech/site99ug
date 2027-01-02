import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type Need = { id: string; item: string; qty: number; unit_price_ugx: number; payer: string; status: string; note: string | null };
export type ShootRow = { id: string; shoot_date: string | null; call_time: string | null; location: string | null; status: string; needs: Need[] };
/** The client's shoot days, soonest first, with what they have to get ready. Drafts the team is still planning stay out. */
export function useShootsOf(id: string, on = true) {
  return useQuery({
    queryKey: ["client-shoots", id], enabled: on, staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("shoot_days").select("id, shoot_date, call_time, location, status").eq("resident_id", id).not("shoot_date", "is", null).order("shoot_date");
      if (error) throw new Error(error.message);
      const days = ((data as unknown as ShootRow[]) ?? []).filter((d) => d.status !== "draft" || d.shoot_date);
      const n = days.length ? await supabase.from("shoot_day_client_needs").select("id, shoot_day_id, item, qty, unit_price_ugx, payer, status, note, visible_to_client").in("shoot_day_id", days.map((d) => d.id)).eq("visible_to_client", true) : { data: [] };
      const needs = (n.data as unknown as (Need & { shoot_day_id: string })[]) ?? [];
      return days.map((d) => ({ ...d, needs: needs.filter((x) => x.shoot_day_id === d.id) }));
    },
  }).data;
}
