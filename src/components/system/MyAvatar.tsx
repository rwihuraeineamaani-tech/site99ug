import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { avatarUrls } from "@/lib/staffProfile";
import { AVATAR_CHANGED } from "@/lib/people";
import { cn } from "@/lib/utils";

const cache = new Map<string, { url: string; at: number }>();

/** The signed-in person's photo, or null. Asked for once and shared by every place that shows it. */
export function useMyPhoto(userId: string | null) {
  const [url, setUrl] = useState<string | null>(() => (userId ? cache.get(userId)?.url ?? null : null));
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const again = () => { cache.clear(); setTick((n) => n + 1); };
    addEventListener(AVATAR_CHANGED, again);
    return () => removeEventListener(AVATAR_CHANGED, again);
  }, []);
  useEffect(() => {
    if (!userId) return setUrl(null);
    const hit = cache.get(userId);
    if (hit && Date.now() - hit.at < 45 * 60_000) return setUrl(hit.url || null);
    let off = false;
    (async () => {
      const { data } = await supabase.from("team_members").select("avatar_url").eq("user_id", userId).maybeSingle();
      const path = (data as { avatar_url?: string | null } | null)?.avatar_url;
      const got = path ? (await avatarUrls([path])).get(path) ?? "" : "";
      cache.set(userId, { url: got, at: Date.now() });
      if (!off) setUrl(got || null);
    })().catch(() => undefined);
    return () => { off = true; };
  }, [userId, tick]);
  return url;
}

/** Photo or initials on a round ball. */
export function Avatar({ name, photo, className }: { name: string; photo?: string | null; className?: string }) {
  const initials = name.split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("") || "S9";
  return (
    <span className={cn("round ball relative grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full text-sm font-extrabold text-white", className)}>
      {photo ? <img src={photo} alt="" className="h-full w-full object-cover" /> : initials}
    </span>
  );
}
