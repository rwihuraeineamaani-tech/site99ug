import { useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useStudio } from "@/hooks/useStudio";
import type { Gear, GearBooking, ShootDay, Shot } from "@/lib/shoots";

export type OnSet = { id: string; talent_id: string; shoot_day_id: string; status: string; name: string; photo: string | null };
const KEY = ["shoots"];
async function load() {
  const [days, shots, gear, books, booked] = await Promise.all([
    supabase.from("shoot_days").select("*").order("shoot_date", { ascending: false, nullsFirst: true }).limit(500),
    supabase.from("shoot_day_items").select("*").order("created_at").limit(4000),
    supabase.from("equipment").select("*").order("category").order("name"),
    supabase.from("shoot_day_equipment").select("*").limit(4000),
    supabase.from("talent_bookings" as never).select("id, talent_id, shoot_day_id, status, talent(name, photo_path)").not("shoot_day_id", "is", null).neq("status", "cancelled"),
  ]);
  const bad = days.error ?? shots.error ?? gear.error ?? books.error;
  if (bad) throw new Error(bad.message);
  return {
    days: (days.data as unknown as ShootDay[]) ?? [], gear: (gear.data as unknown as Gear[]) ?? [], books: (books.data as unknown as GearBooking[]) ?? [],
    shots: ((shots.data as unknown as Shot[]) ?? []).map((s) => ({ ...s, outcome: s.outcome ?? "planned" })),
    talent: ((booked.data as unknown as (OnSet & { talent: { name: string; photo_path: string | null } | null })[]) ?? []).map((b): OnSet => ({ id: b.id, talent_id: b.talent_id, shoot_day_id: b.shoot_day_id, status: b.status, name: b.talent?.name ?? "Talent", photo: b.talent?.photo_path ?? null })),
  };
}
const EMPTY: Awaited<ReturnType<typeof load>> = { days: [], gear: [], books: [], shots: [], talent: [] };

/** Shoot days, their shots and the kit, asked for once and shared by the shoot and equipment pages. */
export function useShoots() {
  const st = useStudio(), qc = useQueryClient();
  const q = useQuery({ queryKey: KEY, queryFn: load, enabled: !!st.userId, staleTime: 15_000, refetchInterval: 60_000, refetchOnWindowFocus: true });
  const d = q.data ?? EMPTY;
  const { ownerName, refresh: again } = st;
  const refresh = useCallback(async () => { await Promise.all([qc.invalidateQueries({ queryKey: KEY }), again()]); }, [qc, again]);
  const owner = useCallback((x: ShootDay) => ownerName(x), [ownerName]);
  return { ...d, st, owner, refresh, loading: q.isLoading || st.loading, error: (q.error ?? st.error) as Error | null };
}
export type Shoots = ReturnType<typeof useShoots>;
