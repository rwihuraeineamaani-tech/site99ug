import { contentKind } from "@/lib/contentFlow";

/** Every type a post can be, in the order they are offered. The words "video", "photo", "graphic" and so on also decide which numbers and monthly counts it goes into. */
export const POST_TYPES: { type: string; short: string; hint: string }[] = [
  { type: "Vertical short-form video", short: "Short video", hint: "Reels, TikTok, Shorts" },
  { type: "Long-form video", short: "Long video", hint: "YouTube, interviews" },
  { type: "Poster", short: "Poster", hint: "One designed picture" },
  { type: "Carousel", short: "Carousel", hint: "Several slides" },
  { type: "Photo set", short: "Photos", hint: "Taken on a shoot" },
  { type: "Story graphic", short: "Story", hint: "Up for a day" },
  { type: "Banner or flyer graphic", short: "Banner or flyer", hint: "Print, page covers" },
  { type: "Motion graphic video", short: "Motion graphic", hint: "Animated, no filming" },
];
export const TYPE_NAMES = POST_TYPES.map((t) => t.type);
export const typeShort = (type: string) => POST_TYPES.find((t) => t.type === type)?.short ?? (/long/i.test(type) ? "Long video" : /carousel/i.test(type) ? "Carousel" : /poster/i.test(type) ? "Poster" : /photo/i.test(type) ? "Photos" : contentKind(type) === "video" && /video|reel|vlog/i.test(type) ? "Short video" : type);

/** How a post is made, and the words that go with it. */
export type Way = {
  key: "film" | "photos" | "design" | "motion";
  /** Whether it normally needs a shoot day first. */
  shoot: boolean;
  /** Moving pictures are watched and commented on by the second. Still ones are looked at. */
  still: boolean;
  step: string; note: string; noun: string; maker: "editor" | "designer"; doing: string; look: "Watch" | "Look at";
};
const WAYS: Record<Way["key"], Way> = {
  film: { key: "film", shoot: true, still: false, step: "Edit", note: "Make the cut", noun: "cut", maker: "editor", doing: "Being edited", look: "Watch" },
  photos: { key: "photos", shoot: true, still: true, step: "Edit", note: "Choose and retouch", noun: "photos", maker: "editor", doing: "Being retouched", look: "Look at" },
  design: { key: "design", shoot: false, still: true, step: "Design", note: "Make the design", noun: "design", maker: "designer", doing: "Being designed", look: "Look at" },
  motion: { key: "motion", shoot: false, still: false, step: "Design", note: "Animate it", noun: "cut", maker: "designer", doing: "Being animated", look: "Watch" },
};
export const wayOf = (type: string | null | undefined): Way => (/motion|animat/i.test(type ?? "") ? WAYS.motion : contentKind(type) === "video" ? WAYS.film : /photo/i.test(type ?? "") ? WAYS.photos : WAYS.design);

/** The jobs that make this kind of post. An editor may also do a design, as the team already does. */
export const isMaker = (role: string, type?: string | null) => (type && wayOf(type).key !== "film" ? /edit|design|retouch|animat|illustrat/i : /edit/i).test(role);
