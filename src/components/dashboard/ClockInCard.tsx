import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type Rec = { clock_in_at: string | null; clock_out_at: string | null; status: string; late_minutes: number };
type Settings = { enabled: boolean; enforce_cutoff: boolean; cutoff_time: string; grace_min: number; work_days: number[]; exempt_user_ids: string[]; require_clockout: boolean; geofence_enabled: boolean };

export const kampalaDay = () => new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);
const t = (n: string) => supabase.from(n as never);
const hm = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { timeZone: "Africa/Kampala", hour: "2-digit", minute: "2-digit" });

export default function ClockInCard({ userId, look = "card" }: { userId: string | null; look?: "card" | "ink" | "nudge" }) {
  const [s, setS] = useState<Settings | null>(null);
  const [rec, setRec] = useState<Rec | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    if (!userId) return;
    const [a, b] = await Promise.all([
      t("attendance_settings").select("*").maybeSingle(),
      t("attendance_records").select("clock_in_at,clock_out_at,status,late_minutes").eq("user_id", userId).eq("day", kampalaDay()).maybeSingle(),
    ]);
    setS(a.data as unknown as Settings);
    setRec(b.data as unknown as Rec);
  };
  useEffect(() => { load(); }, [userId]);

  if (!s || !s.enabled || !userId || s.exempt_user_ids.includes(userId)) return null;
  const dow = new Date(`${kampalaDay()}T00:00:00Z`).getUTCDay();
  const workday = s.work_days.includes(dow);
  const cutoff = s.cutoff_time.slice(0, 5);

  const getPos = () =>
    new Promise<GeolocationPosition | null>((res) => {
      if (!s.geofence_enabled || !navigator.geolocation) return res(null);
      navigator.geolocation.getCurrentPosition(res, () => res(null), { enableHighAccuracy: true, timeout: 10000 });
    });

  const clockIn = async () => {
    setBusy(true);
    const pos = await getPos();
    const { error } = await supabase.rpc("clock_in" as never, { _note: note || null, _lat: pos?.coords.latitude ?? null, _lng: pos?.coords.longitude ?? null } as never);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Clocked in");
    setNote("");
    load();
  };
  const clockOut = async () => {
    setBusy(true);
    const { error } = await supabase.rpc("clock_out" as never);
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Clocked out, see you tomorrow");
    load();
  };

  let status = "Not clocked in yet";
  if (rec?.status === "excused") status = "Excused today";
  else if (rec?.clock_in_at) status = rec.status === "late" ? `In at ${hm(rec.clock_in_at)}, late by ${rec.late_minutes} min` : `In at ${hm(rec.clock_in_at)}, on time`;
  if (rec?.clock_out_at) status += `, out at ${hm(rec.clock_out_at)}`;

  const waiting = !rec?.clock_in_at && rec?.status !== "excused";
  // On the phone home this only shows while it is still to be done.
  if (look === "nudge" && (!waiting || !workday)) return null;
  if (look === "ink")
    return (
      <div className="mt-4 flex items-center justify-between gap-3">
        <span className="text-[15px] font-semibold">{waiting ? "Not clocked in" : status}</span>
        {waiting && <button type="button" disabled={busy} onClick={clockIn} className="hero-btn focus-ring min-h-11 px-5 text-[15px] font-bold disabled:opacity-50">Clock in</button>}
        {rec?.clock_in_at && !rec.clock_out_at && <button type="button" disabled={busy} onClick={clockOut} className="hero-btn focus-ring min-h-11 px-5 text-[15px] font-bold disabled:opacity-50">Clock out</button>}
      </div>
    );

  return (
    <section className="mb-3.5 flex flex-col gap-3 rounded-xl border border-rule bg-paper-sunken px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-ink-soft">
        <strong className="font-bold text-ink">{status}{/[.!?]$/.test(status) ? "" : "."}</strong>{" "}
        {workday ? (s.enforce_cutoff ? `Clock in by ${cutoff}, with ${s.grace_min} minutes to spare.` : "Clock in when you start work.") : "It is not a working day, so it is optional."}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {!rec?.clock_in_at && rec?.status !== "excused" && (
          <>
            {workday && <input className="field min-h-11 w-auto py-1.5 text-sm" aria-label="Note" placeholder="Note, if you are late" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />}
            <button disabled={busy} onClick={clockIn} className="tab-btn focus-ring disabled:opacity-50">Clock in</button>
          </>
        )}
        {rec?.clock_in_at && !rec.clock_out_at && <button disabled={busy} onClick={clockOut} className="tab-btn focus-ring disabled:opacity-50">Clock out</button>}
      </div>
    </section>
  );
}
