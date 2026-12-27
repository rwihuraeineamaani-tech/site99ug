import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { avatarUrls } from "@/lib/staffProfile";
import { logoUrls } from "@/lib/logo";
import { AVATAR_CHANGED } from "@/lib/people";

type Entry = { id: string; name: string; title: string | null; photo: string | null };
export type Directory = { team: Map<string, Entry>; clients: Map<string, Entry> };
const NONE: Directory = { team: new Map(), clients: new Map() };

async function load(): Promise<Directory> {
  const [t, r] = await Promise.all([supabase.from("team_members").select("user_id, display_name, email, title, avatar_url"), supabase.from("residents").select("id, name, avatar_url")]);
  if (t.error) throw new Error(t.error.message);
  const team = (t.data as unknown as { user_id: string | null; display_name: string | null; email: string; title: string | null; avatar_url: string | null }[]).filter((m) => m.user_id);
  const clients = (r.data as unknown as { id: string; name: string; avatar_url: string | null }[] | null) ?? [];
  const [photos, logos] = await Promise.all([avatarUrls(team.map((m) => m.avatar_url ?? "")).catch(() => new Map<string, string>()), logoUrls(clients.filter((c) => c.avatar_url)).catch(() => ({}) as Record<string, string>)]);
  return {
    team: new Map(team.map((m) => [m.user_id as string, { id: m.user_id as string, name: m.display_name?.trim() || m.email.split("@")[0], title: m.title, photo: photos.get(m.avatar_url ?? "") ?? null }])),
    clients: new Map(clients.map((c) => [c.name, { id: c.id, name: c.name, title: null, photo: logos[c.id] ?? null }])),
  };
}

/** Everyone's name and photo, asked for once and shared by every screen. The database decides who is in it, so a client or talent sees no team here. */
export function usePeople(): Directory {
  const qc = useQueryClient();
  /* The photo links last an hour, so they are renewed before they stop working. */
  const { data } = useQuery({ queryKey: ["people"], queryFn: load, staleTime: 10 * 60_000, refetchInterval: 45 * 60_000, refetchOnWindowFocus: true });
  useEffect(() => { const again = () => void qc.invalidateQueries({ queryKey: ["people"] }); addEventListener(AVATAR_CHANGED, again); return () => removeEventListener(AVATAR_CHANGED, again); }, [qc]);
  return data ?? NONE;
}
