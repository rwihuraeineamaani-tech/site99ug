const NAME = /\.(heic|heif)$/i;
export const isHeic = (f: { name: string; type?: string }) => NAME.test(f.name) || /^image\/hei[cf]/i.test(f.type ?? "");
export const HEIC = ".heic,.heif,image/heic,image/heif";

/**
 * iPhones save photos as HEIC, which most computers, browsers and Android phones cannot open. This makes a JPG from one
 * before it is saved, on the person's own device. Any other file comes back as it is.
 */
export async function readable(f: File): Promise<File> {
  if (!isHeic(f)) return f;
  let jpg: Blob | null = null;
  try {
    /* Safari opens HEIC by itself, which is much faster. */
    const pic = await createImageBitmap(f, { imageOrientation: "from-image" }), c = document.createElement("canvas");
    c.width = pic.width; c.height = pic.height; c.getContext("2d")?.drawImage(pic, 0, 0); pic.close();
    jpg = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.92));
  } catch { /* Every other browser needs the converter, which is only downloaded now. */ }
  if (!jpg) {
    const { heicTo } = await import("heic-to").catch(() => { throw new Error("The iPhone photo reader did not load. Check your internet and try again."); });
    try { jpg = (await heicTo({ blob: f, type: "image/jpeg", quality: 0.92 })) as Blob; } catch { throw new Error(`${f.name} could not be opened. Send it as a JPG.`); }
  }
  return new File([jpg], f.name.replace(NAME, "") + ".jpg", { type: "image/jpeg", lastModified: f.lastModified });
}
