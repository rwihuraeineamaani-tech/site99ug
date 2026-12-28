import { readable } from "@/lib/heic";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const BUCKET = "studio-photos";
/** Pictures of talent and kit. Each link lasts an hour. */
export function usePhotos(paths: (string | null | undefined)[]) {
  const key = [...new Set(paths.filter((p): p is string => !!p))].sort();
  const { data } = useQuery({ queryKey: ["studio-photos", key.join("|")], enabled: key.length > 0, staleTime: 50 * 60_000, queryFn: async () => {
    const { data } = await supabase.storage.from(BUCKET).createSignedUrls(key, 3600);
    return Object.fromEntries((data ?? []).filter((x) => x.path && x.signedUrl).map((x) => [x.path as string, x.signedUrl])) as Record<string, string>;
  } });
  return data ?? {};
}
/** Phone pictures are huge. This keeps the longest side to 1200 pixels. */
async function shrink(raw: File, max = 1200): Promise<Blob> {
  const file = await readable(raw);
  const pic = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => { throw new Error("That picture could not be read. Try a JPG or PNG."); });
  const k = Math.min(1, max / Math.max(pic.width, pic.height)), c = document.createElement("canvas");
  c.width = Math.round(pic.width * k); c.height = Math.round(pic.height * k);
  const x = c.getContext("2d") as CanvasRenderingContext2D; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(pic, 0, 0, c.width, c.height); pic.close();
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("That picture could not be saved."))), "image/jpeg", 0.86));
}
export async function savePhoto(folder: "talent" | "kit", id: string, file: File): Promise<string> {
  const small = await shrink(file), path = `${folder}/${id}/${Date.now()}.jpg`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, small, { contentType: "image/jpeg" });
  if (error) throw new Error(error.message);
  return path;
}
