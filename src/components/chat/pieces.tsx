import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Search } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import PhoneSheet from "@/components/phone/PhoneSheet";
import Scene from "@/components/phone/Scene";
import { StatusChip } from "@/components/system/StatusChip";
import { useIsMobile } from "@/hooks/use-mobile";
import { EMOJI, recentEmoji, usedEmoji } from "@/components/chat/emoji";
import { findItems, type Linkable, type LinkKind } from "@/lib/chatText";
import { usePeople } from "@/hooks/usePeople";
import type { ChatPerson } from "@/lib/chat";
import { pageOf } from "@/lib/people";
import { cn } from "@/lib/utils";

const hash = (s: string) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
const letters = (n: string) => n.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
/** Their photo, or a client's logo. Without one, their initials, always in the same colour. */
export function Face({ id, name, className }: { id?: string; name: string; className?: string }) {
  const dir = usePeople(), person = dir.team.get(id ?? ""), logo = person ? null : dir.clients.get(name)?.photo, src = person?.photo ?? logo;
  return <span aria-hidden className={cn("round ball grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full text-[15px] font-extrabold text-white", ["", "ball-1", "ball-2", "ball-3"][hash(name) % 4], className)}>{src ? <img src={src} alt="" className={cn("h-full w-full", logo ? "bg-white object-contain" : "object-cover")} /> : letters(name)}</span>;
}
/** Where pressing this person leads, or null when there is nothing to open. */
export function usePageOf(isStaff: boolean) { const dir = usePeople(); return (p: ChatPerson) => pageOf(p, dir, isStaff); }

/** A press held for half a second, or a right click, without fighting the scroll. */
export function useHold(fn: () => void) {
  const t = useRef<number>(), at = useRef<[number, number]>([0, 0]), fired = useRef(false);
  const stop = () => window.clearTimeout(t.current);
  useEffect(() => stop, []);
  return {
    onPointerDown: (e: React.PointerEvent) => { fired.current = false; if (e.pointerType === "mouse") return; at.current = [e.clientX, e.clientY]; stop(); t.current = window.setTimeout(() => { fired.current = true; navigator.vibrate?.(10); fn(); }, 450); },
    onPointerMove: (e: React.PointerEvent) => { if (Math.hypot(e.clientX - at.current[0], e.clientY - at.current[1]) > 9) stop(); },
    onPointerUp: stop, onPointerCancel: stop, onPointerLeave: stop,
    onContextMenu: (e: React.MouseEvent) => { e.preventDefault(); stop(); if (!fired.current) { fired.current = true; fn(); } },
    onClickCapture: (e: React.MouseEvent) => { if (fired.current) { e.preventDefault(); e.stopPropagation(); fired.current = false; } },
  };
}

/** A sheet from the bottom on a phone, a small window on a computer. */
export function Panel({ title, sub, open, onClose, children }: { title: string; sub?: string; open: boolean; onClose: () => void; children: ReactNode }) {
  const phone = useIsMobile();
  if (phone) return <PhoneSheet title={title} sub={sub} open={open} onClose={onClose}>{children}</PhoneSheet>;
  return <Dialog open={open} onOpenChange={(v) => !v && onClose()}><DialogContent className="max-h-[85vh] max-w-md overflow-y-auto"><DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{sub ?? ""}</DialogDescription></DialogHeader>{children}</DialogContent></Dialog>;
}

const PIC: Record<LinkKind, string> = { client: "sales", content: "content", project: "strategy", shoot: "shoots", person: "personal" };
export const ItemPicture = ({ item, className }: { item: Linkable; className?: string }) => item.kind === "person" ? <Face id={item.id} name={item.title} className={cn("h-10 w-10 text-[13px]", className)} /> : <Scene {...(item.kind === "content" ? { seed: item.id } : { kind: PIC[item.kind] })} className={cn("h-[46px] w-9", className)} />;

/** The thing a message names, as a small card that opens it. */
export function ItemCard({ item, onOpen }: { item: Linkable; onOpen?: () => void }) {
  const inner = <><ItemPicture item={item} /><span className="min-w-0 flex-1"><span className="line-clamp-2 text-[15px] font-bold leading-snug text-ink">{item.title}</span><span className="block truncate text-sm text-ink-soft">{item.sub}</span></span>{item.tag && <StatusChip value={item.tag} className="max-w-[8.5rem] shrink-0 !whitespace-normal text-center" />}{item.to && <ChevronRight className="h-4 w-4 shrink-0 text-ink-faint" aria-hidden />}</>;
  const look = "pane flex min-h-[62px] w-full items-center gap-3 rounded-lg px-3 py-2 text-left";
  return item.to ? <Link to={item.to} onClick={onOpen} className={cn(look, "focus-ring")}>{inner}</Link> : <div className={look}>{inner}</div>;
}

const KINDS: [LinkKind | "all", string][] = [["all", "All"], ["client", "Clients"], ["content", "Content"], ["shoot", "Shoots"], ["project", "Projects"], ["person", "People"]];
/** What to mention, narrowing as the person types after the @. */
export function MentionList({ items, query, active, onPick, note }: { items: Linkable[]; query: string; active: number; onPick: (i: Linkable) => void; note?: string }) {
  const [kind, setKind] = useState<LinkKind | "all">("all");
  const has = KINDS.filter(([k]) => k === "all" || items.some((i) => i.kind === k));
  const list = findItems(items, query, kind);
  const box = useRef<HTMLUListElement>(null);
  useEffect(() => { box.current?.querySelector('[data-on="true"]')?.scrollIntoView({ block: "nearest" }); }, [active]);
  return (
    <div className="border-t border-rule" onPointerDown={(e) => { if (e.pointerType === "mouse" || (e.target as HTMLElement).closest("button")) e.preventDefault(); }}>
      {has.length > 2 && <div role="group" aria-label="Kind" className="no-scrollbar flex gap-1.5 overflow-x-auto px-3 pt-2.5">{has.map(([k, l]) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={cn("focus-ring min-h-9 shrink-0 rounded-md px-3 text-sm font-bold", kind === k ? "hero-ink" : "bg-paper-sunken text-ink")}>{l}</button>)}</div>}
      <ul ref={box} role="listbox" aria-label="Mention" className="max-h-[min(15rem,32vh)] overflow-y-auto overscroll-contain px-3 py-1.5">
        {list.map((i, n) => (
          <li key={`${i.kind}-${i.id}`} role="option" aria-selected={n === active} data-on={n === active}>
            <button type="button" tabIndex={-1} onClick={() => onPick(i)} className={cn("flex min-h-[58px] w-full items-center gap-3 rounded-lg px-1.5 py-1.5 text-left", n === active && "md:bg-paper-sunken")}>
              <ItemPicture item={i} className={i.kind === "person" ? undefined : "h-10 w-8"} /><span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-bold text-ink">{i.title}</span><span className="block truncate text-sm text-ink-soft">{[i.sub, i.kind === "content" ? i.find?.split(" ")[0] : null].filter(Boolean).join(", ")}</span></span>{i.tag && <StatusChip value={i.tag} />}
            </button>
          </li>
        ))}
        {!list.length && <li className="px-1.5 py-4 text-[15px] text-ink-soft">{items.length ? "Nothing with that name." : "Nothing to mention here yet."}</li>}
      </ul>
      {note && <p className="px-4 pb-2 text-[13px] text-ink-soft">{note}</p>}
    </div>
  );
}

export function EmojiPanel({ onPick }: { onPick: (e: string) => void }) {
  const [q, setQ] = useState("");
  const [recent] = useState(recentEmoji);
  const w = q.trim().toLowerCase();
  const groups = w ? [{ name: "Found", list: EMOJI.flatMap((g) => g.list).filter(([, k]) => k.includes(w)) }] : [...(recent.length ? [{ name: "Used lately", list: recent.map((e) => [e, e] as [string, string]) }] : []), ...EMOJI];
  return (
    <div className="border-t border-rule">
      <label className="relative mx-3 mt-2.5 block"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" aria-hidden /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search emojis" aria-label="Search emojis" className="field min-h-11 w-full !pl-9 text-base" /></label>
      <div className="h-[min(15rem,34vh)] overflow-y-auto overscroll-contain px-3 pb-2">
        {groups.map((g) => (
          <section key={g.name}>
            <h3 className="sticky top-0 z-[1] bg-paper py-1.5 text-[13px] font-semibold text-ink-soft">{g.name}</h3>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))]">{g.list.map(([e, k]) => <button key={e} type="button" aria-label={k} onClick={() => { usedEmoji(e); onPick(e); }} className="focus-ring grid h-11 place-items-center rounded-lg text-[27px] leading-none hover:bg-paper-sunken">{e}</button>)}</div>
            {!g.list.length && <p className="py-3 text-[15px] text-ink-soft">No emoji for that word.</p>}
          </section>
        ))}
      </div>
    </div>
  );
}
