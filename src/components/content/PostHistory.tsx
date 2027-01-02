import { useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { Box, soft } from "@/components/content/bits";
import { Who, WhoPhoto } from "@/components/people/Who";
import { GROUPS, loadHistory, say, tidy, whoDid, type Group, type Line } from "@/lib/contentHistory";
import { cn } from "@/lib/utils";

const K = (o: Intl.DateTimeFormatOptions, iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Africa/Kampala", ...o });
const dayOf = (iso: string) => K({ weekday: "long", day: "numeric", month: "long", year: "numeric" }, iso);
const short = (iso: string) => K({ day: "numeric", month: "short" }, iso);

/** Everything that happened to one post: who uploaded, commented, approved, copied the caption and pasted the links. */
export default function PostHistory({ id, client, nameOf, stamp, fallback }: { id: string; client: string; nameOf: (u: string) => string; /** Changes whenever the post was read again. */ stamp: unknown; /** Shown until the database keeps history. */ fallback: ReactNode }) {
  const [show, setShow] = useState<Group | "all">("all"), [all, setAll] = useState(false);
  const q = useQuery({ queryKey: ["post-history", id], queryFn: () => loadHistory(id), refetchOnWindowFocus: true, refetchInterval: 60_000 }), again = q.refetch;
  useEffect(() => { void again(); }, [stamp, again]);
  const person = (l: Line) => (l.kind === "staff" && l.actor ? <Who id={l.actor} name={nameOf(l.actor)} bare className="font-bold text-ink" /> : <b className="text-ink">{l.kind === "client" ? client : l.kind === "system" ? "The system" : "Somebody"}</b>);
  if (q.data === null) return <>{fallback}</>;
  if (!q.data) return <Box title="History"><p className="text-[15px] text-ink-soft">{q.error ? "The history did not load." : "Loading the history."}</p></Box>;
  const lines = tidy(q.data), told = lines.map((l) => ({ l, s: say(l, nameOf) })), list = told.filter((x) => show === "all" || x.s.group === show), cut = all ? list : list.slice(0, 12), roles = whoDid(lines);
  const days = cut.reduce((m, x) => { const d = dayOf(x.l.at); m.set(d, [...(m.get(d) ?? []), x]); return m; }, new Map<string, typeof cut>());
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      {roles.length > 0 && <Box title="Who did what"><dl className="divide-y divide-rule">{roles.map((r) => <div key={r.label} className="flex items-start justify-between gap-4 py-2.5 text-[15px]"><dt className="shrink-0 text-ink-soft">{r.label}</dt><dd className="grid min-w-0 gap-1 text-right">{r.lines.slice(0, 4).map((l) => <span key={l.id}>{l.kind === "unknown" ? <span className="text-ink-soft">Name not recorded</span> : person(l)}<span className="num text-ink-soft">, {short(l.at)}</span></span>)}{r.lines.length > 4 && <span className="text-ink-soft">and {r.lines.length - 4} more</span>}</dd></div>)}</dl></Box>}
      <Box title="History" hint={`${lines.length} ${lines.length === 1 ? "entry" : "entries"}`}>
        <div className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4 py-0.5 md:-mx-5 md:px-5" role="group" aria-label="What to show">{GROUPS.filter(([k]) => k === "all" || told.some((x) => x.s.group === k)).map(([k, l]) => <button key={k} type="button" aria-pressed={show === k} onClick={() => { setShow(k); setAll(false); }} className={cn("tab-btn focus-ring shrink-0", show === k && "hero-ink")}>{l}</button>)}</div>
        {!list.length && <p className="text-[15px] text-ink-soft">Nothing yet.</p>}
        {[...days].map(([d, l]) => <section key={d} className="mt-4 first:mt-0"><h3 className="mb-1 text-sm font-semibold text-ink-soft">{d}</h3><ol>{l.map(({ l: x, s }) => (
          <li key={x.id} className="flex gap-3 py-2"><span className="mt-0.5 shrink-0">{x.kind === "staff" && x.actor ? <WhoPhoto id={x.actor} name={nameOf(x.actor)} className="h-8 w-8 text-xs" /> : <span aria-hidden className="round grid h-8 w-8 place-items-center rounded-full bg-paper-sunken text-xs font-bold text-ink-soft">{x.kind === "client" ? client.slice(0, 1).toUpperCase() : x.kind === "system" ? "99" : "?"}</span>}</span>
            <div className="min-w-0 flex-1"><p className="text-[15px] leading-snug">{person(x)} {s.text}<span className="num text-ink-soft">, {K({ hour: "2-digit", minute: "2-digit" }, x.at)}</span></p>
              {s.quote && <p className="mt-1 line-clamp-4 whitespace-pre-wrap break-words rounded-lg bg-paper-sunken px-3 py-2 text-[15px]">{s.quote}</p>}
              {s.url && <a href={s.url} target="_blank" rel="noopener noreferrer" className="focus-ring mt-1 inline-flex max-w-full items-center gap-1.5 rounded text-[15px] font-bold text-signal"><span className="truncate">{s.url.replace(/^https?:\/\/(www\.)?/, "")}</span><ExternalLink className="h-4 w-4 shrink-0" aria-hidden /></a>}
            </div></li>))}</ol></section>)}
        {list.length > cut.length && <button type="button" onClick={() => setAll(true)} className={cn(soft, "mt-3 w-full")}>Show all {list.length}</button>}
        {lines.some((x) => x.old && x.kind === "unknown") && <p className="mt-3 text-sm text-ink-soft">Somebody means the name was not being recorded at the time.</p>}
      </Box>
    </div>
  );
}
