import { cn } from "@/lib/utils";

/** Flat little pictures, one for each kind of job, so a card is known before it is read. Shapes are layered back to front. */
type Art = { bg: string; d: [string, string][] };
const ART: Record<string, Art> = {
  content: { bg: "#1f2447", d: [["#38407a", "M0 96h90v44H0z"], ["#f3f3fb", "M16 34h58v62H16z"], ["#c5281e", "M38 50l22 15-22 15z"], ["#ffd24a", "M66 14a9 9 0 1 1 0 18 9 9 0 0 1 0-18"]] },
  shoots: { bg: "#c5362c", d: [["#8d1710", "M0 112h90v28H0z"], ["#fff", "M14 58h44v36H14zM58 70l20-12v36L58 82z"], ["#17171b", "M22 34a13 13 0 1 1 0 26 13 13 0 0 1 0-26M48 32a14 14 0 1 1 0 28 14 14 0 0 1 0-28"], ["#ffd24a", "M22 68h10v6H22z"]] },
  approvals: { bg: "#0f5b4c", d: [["#0a4337", "M0 104h90v36H0z"], ["#fff", "M20 28h50v74H20z"], ["#cfe7df", "M28 40h34v5H28zM28 51h26v5H28z"], ["#c5281e", "M33 76l9 9 19-21 6 6-25 27-15-15z"]] },
  finance: { bg: "#17171b", d: [["#33333c", "M0 108h90v32H0z"], ["#fff", "M22 24h46v84l-8-6-8 6-7-6-8 6-7-6-8 6z"], ["#d5d5dc", "M30 38h30v5H30zM30 50h30v5H30z"], ["#c5281e", "M30 68h30v12H30z"]] },
  sales: { bg: "#f0a51d", d: [["#c97e05", "M0 110h90v30H0z"], ["#17171b", "M12 98h14V72H12zM34 98h14V54H34zM56 98h14V34H56z"], ["#c5281e", "M56 34h14v64H56z"], ["#fff", "M14 52l22-20 10 8 22-24 5 4-26 30-11-8-19 16z"]] },
  legal: { bg: "#3a2a63", d: [["#251943", "M0 110h90v30H0z"], ["#fff", "M18 22h42l14 14v72H18z"], ["#cfc6e6", "M60 22v14h14zM28 50h36v5H28zM28 62h36v5H28zM28 74h22v5H28z"], ["#c5281e", "M56 82a10 10 0 1 1 0 20 10 10 0 0 1 0-20"]] },
  strategy: { bg: "#1580ad", d: [["#0c5f84", "M0 108h90v32H0z"], ["#fff", "M45 28a34 34 0 1 1 0 68 34 34 0 0 1 0-68"], ["#c5281e", "M45 38a24 24 0 1 1 0 48 24 24 0 0 1 0-48"], ["#fff", "M45 50a12 12 0 1 1 0 24 12 12 0 0 1 0-24"]] },
  operations: { bg: "#23423a", d: [["#16302a", "M0 108h90v32H0z"], ["#f3f7f5", "M45 28a34 34 0 1 1 0 68 34 34 0 0 1 0-68"], ["#17171b", "M42 40h6v20l14 9-3 5-17-11z"], ["#c5281e", "M45 58a5 5 0 1 1 0 10 5 5 0 0 1 0-10"]] },
  leadership: { bg: "#7a1f49", d: [["#551232", "M0 108h90v32H0z"], ["#f7e9f0", "M24 24h6v84h-6z"], ["#ffd24a", "M30 28h42l-10 15 10 15H30z"], ["#c5281e", "M20 104h14v8H20z"]] },
  personal: { bg: "#d8e4d2", d: [["#b7cbae", "M0 108h90v32H0z"], ["#fff", "M18 28h54v74H18z"], ["#c5281e", "M26 42h9v9h-9zM26 60h9v9h-9z"], ["#17171b", "M41 44h24v5H41zM41 62h24v5H41zM26 78h9v9h-9zM41 80h16v5H41z"]] },
};
/** Extra looks for posts without a video yet, so a wall of them is not all one colour. */
const POSTS: Art[] = [ART.content,
  { bg: "#7a2147", d: [["#4f0f2b", "M0 112h90v28H0z"], ["#fbeef3", "M16 40h58L48 76v34h12v5H30v-5h12V76z"], ["#ff9d3a", "M25 46h40L45 72z"], ["#d9231a", "M62 26a8 8 0 1 1 0 16 8 8 0 0 1 0-16"]] },
  { bg: "#90d2ec", d: [["#1584bb", "M0 66h90v74H0z"], ["#fff", "M0 82h90v3H0zM0 108h90v3H0z"], ["#ffcf3a", "M66 14a13 13 0 1 1 0 26 13 13 0 0 1 0-26"], ["#5b2d1c", "M45 90a8 8 0 1 1 0 16 8 8 0 0 1 0-16"]] },
  { bg: "#f0a81e", d: [["#c5281e", "M0 124h90v16H0z"], ["#5b2d1c", "M52 24a11 11 0 1 1 0 22 11 11 0 0 1 0-22"], ["#17171b", "M36 50h24l8 20-8 4-6-12-6 24 14 16-2 20h-10v-16L34 90l-12 22-9-5 16-32z"]] },
  { bg: "#1e4532", d: [["#5b3422", "M0 124h90v16H0z"], ["#e8bb49", "M34 24h12v28l8 16v58H26V68l8-16z"], ["#fff7de", "M26 78h28v24H26z"], ["#cfe9dc", "M62 74h18v50H62z"]] },
];
const pick = (seed: string) => POSTS[[...seed].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % POSTS.length];

export default function Scene({ kind, seed, className }: { kind?: string; seed?: string; className?: string }) {
  const a = seed ? pick(seed) : ART[kind ?? ""] ?? ART.personal;
  return (
    <svg aria-hidden viewBox="0 0 90 140" preserveAspectRatio="xMidYMid slice" className={cn("scene shrink-0", className)} style={{ background: a.bg }}>
      {a.d.map(([fill, d], i) => <path key={i} d={d} fill={fill} />)}
    </svg>
  );
}
