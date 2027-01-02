import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { VIDEO_BUCKET } from "@/lib/contentVideos";
import type { Post } from "@/lib/clientApp";

/* Links are asked for together and kept while the app is open, so a page of posts makes one call. */
const have = new Map<string, string>(), want = new Set<string>(), tellAll = new Set<() => void>();
let timer = 0;
function ask(path: string) {
  if (have.has(path) || want.has(path)) return;
  want.add(path); window.clearTimeout(timer);
  timer = window.setTimeout(async () => {
    const paths = [...want];
    const { data } = await supabase.storage.from(VIDEO_BUCKET).createSignedUrls(paths, 3 * 3600);
    (data ?? []).forEach((x) => { if (x.path && x.signedUrl) have.set(x.path, x.signedUrl); });
    want.clear(); tellAll.forEach((f) => f());
  }, 30);
}
export function useCovers(posts: Post[]): Record<string, string | undefined> {
  const [, set] = useState(0), key = posts.map((p) => p.file?.path ?? "").join("|");
  useEffect(() => { const f = () => set((n) => n + 1); tellAll.add(f); key.split("|").filter(Boolean).forEach(ask); return () => { tellAll.delete(f); }; }, [key]);
  return Object.fromEntries(posts.map((p) => [p.id, p.file ? have.get(p.file.path) : undefined]));
}
