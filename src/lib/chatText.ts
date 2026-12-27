/** What a chat message means: the things it mentions, who it answers, and whether it is only an emoji. Pure, so it is tested. */
export type LinkKind = "client" | "content" | "project" | "shoot" | "person";
export type Linkable = { kind: LinkKind; id: string; label: string; title: string; sub: string; to?: string; tag?: string; find?: string };
export type Part = { text: string } | { url: string } | { item: Linkable; text: string };
export type Quote = { name: string; text: string };

/* The answer goes first, so a phone alert shows it before the words it answers. */
const QUOTE = /\n\n↩ ([^:\n]{1,60}): ([^\n]+)$/;
export const plain = (s: string) => s.replace(QUOTE, "").replace(/\s+/g, " ").trim();
export const snippet = (s: string) => { const t = plain(s); return t.length > 90 ? `${t.slice(0, 89).trimEnd()}…` : t; };
export const withQuote = (text: string, q: Quote | null) => (q ? `${text}\n\n↩ ${q.name.replace(/[:\n]/g, " ").slice(0, 60)}: ${snippet(q.text)}` : text);
export function splitQuote(body: string): { text: string; quote: Quote | null } {
  const m = body.match(QUOTE);
  return m ? { text: body.slice(0, m.index), quote: { name: m[1], text: m[2] } } : { text: body, quote: null };
}

export function emojiCount(s: string): number {
  const t = s.replace(/\s/g, "");
  if (!t || t.length > 40 || !/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(t) || !/^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|\u200d|\ufe0f|\u20e3)+$/u.test(t)) return 0;
  const S = (Intl as unknown as { Segmenter?: new () => { segment: (x: string) => Iterable<unknown> } }).Segmenter;
  return S ? [...new S().segment(t)].length : [...t.replace(/[\u200d\ufe0f]|\p{Emoji_Modifier}/gu, "")].length;
}

const refOf = (label: string) => label.match(/\((IDEA-\d+)\)$/)?.[1];
/** Cuts a message into words, web links and the clients, posts, shoots, projects and people it names. */
export function parts(text: string, items: Linkable[]): Part[] {
  const refs = new Map(items.filter((i) => i.kind === "content").map((i) => [refOf(i.label), i]));
  const names = items.filter((i) => i.kind !== "content" && i.label).sort((a, b) => b.label.length - a.label.length);
  const out: Part[] = [];
  let buf = "", i = 0;
  const flush = () => { if (buf) out.push({ text: buf }); buf = ""; };
  while (i < text.length) {
    const rest = text.slice(i), before = i ? text[i - 1] : " ";
    if (rest[0] === "@" && !/[\w@]/.test(before)) {
      const c = rest.match(/^@([^@\n]{1,200}?) \((IDEA-\d+)\)/), post = c && refs.get(c[2]);
      const hit = post ?? names.find((n) => rest.startsWith(n.label, 1) && !/[\p{L}\p{N}]/u.test(rest[n.label.length + 1] ?? " "));
      if (hit) { const len = post && c ? c[0].length : hit.label.length + 1; flush(); out.push({ item: hit, text: rest.slice(0, len) }); i += len; continue; }
    }
    const u = /[\w/]/.test(before) ? null : rest.match(/^https?:\/\/[^\s<>"]+/);
    if (u) { const url = u[0].replace(/[.,!?;:)]+$/, ""); flush(); out.push({ url }); i += url.length; continue; }
    buf += text[i++];
  }
  flush();
  return out;
}

/** The word being typed after an @, or null when the person is not picking anything. */
export function mentionQuery(before: string, items: Linkable[]): string | null {
  const m = before.match(/(?:^|[\s(])@([^\n@]{0,40})$/);
  if (!m) return null;
  return items.some((i) => m[1].startsWith(`${i.label} `)) ? null : m[1];
}
export function findItems(items: Linkable[], q: string, kind: LinkKind | "all" = "all"): Linkable[] {
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const pool = items.filter((i) => kind === "all" || i.kind === kind);
  if (!words.length) return pool.slice(0, 40);
  const rank = (i: Linkable) => { const t = i.title.toLowerCase(); return t.startsWith(words[0]) ? 0 : t.includes(` ${words[0]}`) ? 1 : 2; };
  return pool.filter((i) => { const t = `${i.label} ${i.sub} ${i.find ?? ""}`.toLowerCase(); return words.every((w) => t.includes(w)); }).sort((a, b) => rank(a) - rank(b)).slice(0, 40);
}

export type Msg = { id: string; sender_id: string; body: string; created_at: string; edited_at?: string | null };
export type Reaction = { emoji: string; ids: string[]; mine: string | null };
/** An answer that is one emoji sits on the message it answers instead of taking a line of its own. */
export function foldReactions<M extends Msg>(list: M[], me: string | null): { shown: M[]; on: Map<string, Reaction[]> } {
  const on = new Map<string, Reaction[]>(), shown: M[] = [];
  list.forEach((m) => {
    const { text, quote } = splitQuote(m.body);
    if (quote && emojiCount(text) === 1) {
      const target = [...shown].reverse().find((x) => snippet(x.body) === quote.text);
      if (target) {
        const row = on.get(target.id) ?? [], e = text.trim(), hit = row.find((r) => r.emoji === e);
        if (hit) { hit.ids.push(m.id); if (m.sender_id === me) hit.mine = m.id; } else row.push({ emoji: e, ids: [m.id], mine: m.sender_id === me ? m.id : null });
        on.set(target.id, row);
        return;
      }
    }
    shown.push(m);
  });
  return { shown, on };
}

const KLA = "Africa/Kampala";
export const dayOf = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: KLA });
export const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: KLA });
const gap = (iso: string, now: Date) => Math.round((Date.parse(dayOf(now.toISOString())) - Date.parse(dayOf(iso))) / 864e5);
export function listTime(iso: string, now = new Date()): string {
  const d = gap(iso, now);
  return d <= 0 ? clock(iso) : d === 1 ? "Yesterday" : new Date(iso).toLocaleDateString("en-GB", d < 7 ? { weekday: "long", timeZone: KLA } : { day: "numeric", month: "short", timeZone: KLA });
}
export function dayTitle(iso: string, now = new Date()): string {
  const d = gap(iso, now);
  return d <= 0 ? "Today" : d === 1 ? "Yesterday" : new Date(iso).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: KLA }).replace(",", "");
}
/** Messages from one person within five minutes sit together. */
export const together = (a: Msg | undefined, b: Msg | undefined) => !!a && !!b && a.sender_id === b.sender_id && dayOf(a.created_at) === dayOf(b.created_at) && Math.abs(Date.parse(b.created_at) - Date.parse(a.created_at)) < 3e5;
