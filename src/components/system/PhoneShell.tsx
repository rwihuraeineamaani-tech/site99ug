import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  ArrowDownToLine, ArrowRightLeft, Banknote, BellRing, CalendarPlus, ChevronDown, CirclePlay, Eye, FileCheck2, Gift, Hash, Home, Lightbulb, LogOut, Menu, MessageCircle, MonitorPlay, Plus, ReceiptText, ScanLine, Send, Settings2, ShieldCheck, Snowflake, Star, Target, Upload, UserPlus, Video, type LucideIcon,
} from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { isFestiveSeason } from "@/components/festive/Festive";
import { itemIsActive, type CreateChoice, type ShellNavGroup } from "@/lib/shellNav";
import { THEME_LABELS, type ThemeMode } from "@/lib/theme";
import { cn } from "@/lib/utils";

const countText = (n: number) => (n > 99 ? "99+" : String(n));
export type PhoneTabItem = { to: string; label: string; icon: LucideIcon; badge?: number; end?: boolean };

/** One icon for each thing that can be started, so the + sheet and the menu tiles match. */
const ACTION_ICON: [RegExp, LucideIcon][] = [
  [/^Approve (content|posts)/, MonitorPlay], [/^Approve money/, Banknote], [/^Upload/, Upload], [/^Post content/, CirclePlay], [/to-do/, BellRing], [/idea|New content/i, Lightbulb], [/shoot/, Video], [/^Ask for money/, Banknote], [/^Log/, Hash], [/^Pay/, ArrowRightLeft],
  [/^Scan/, ScanLine], [/invoice/, ReceiptText], [/leads/, MessageCircle], [/deal/, UserPlus], [/^Book/, CalendarPlus], [/targets/, Target], [/^Assign/, Send], [/calendar/, CalendarPlus], [/^Download/, ArrowDownToLine], [/contract|agreements/, FileCheck2], [/^Ask your/, MessageCircle], [/bookings/, CalendarPlus], [/earnings/, Banknote], [/results/, Star],
];
const iconFor = (label: string) => ACTION_ICON.find(([re]) => re.test(label))?.[1] ?? Plus;

const slot = "focus-ring relative z-[1] flex min-h-[58px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 text-[13px] font-bold leading-tight";

function Tab({ to, label, icon: Icon, badge, end, on, onGo }: PhoneTabItem & { on: boolean; onGo: () => void }) {
  return (
    <NavLink to={to} end={end} onClick={onGo} aria-current={on ? "page" : undefined} aria-label={badge ? `${label}, ${badge} waiting` : label} className={cn(slot, on ? "text-signal" : "text-ink")}>
      <span className="relative grid h-7 w-7 place-items-center">
        <Icon className="h-[25px] w-[25px]" strokeWidth={2} aria-hidden />
        {!!badge && <span className="tiny absolute -right-2 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-[5px] bg-signal px-1 text-[11px] font-bold leading-none text-paper">{countText(badge)}</span>}
      </span>
      <span className={cn("max-w-full truncate", label.length > 7 && "text-xs tracking-[-0.02em]")}>{label}</span>
    </NavLink>
  );
}

/** Floating glass bar: Home, a tab, the red ball, a tab, Menu. A soft plate slides under the page you are on. */
export function PhoneTabBar({ home, tabs, showCreate, onCreate, onMenu, onGo, menuOpen }: { home: PhoneTabItem; tabs: PhoneTabItem[]; showCreate: boolean; onCreate: () => void; onMenu: () => void; onGo: () => void; menuOpen: boolean }) {
  const { pathname, search } = useLocation();
  const [first, ...rest] = tabs;
  const cells = [home, ...(first ? [first] : []), ...(showCreate ? [null] : []), ...rest, "menu" as const];
  const active = menuOpen ? cells.length - 1 : cells.findIndex((c) => c && c !== "menu" && itemIsActive(c, pathname, search));
  return (
    <nav aria-label="Quick navigation" className="glass tabbar fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 grid items-center p-1.5 md:hidden" style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))` }}>
      <span aria-hidden className="tab-plate absolute left-1.5 top-1.5 h-[58px] rounded-xl" style={{ width: `calc((100% - 12px) / ${cells.length})`, transform: `translateX(${Math.max(0, active) * 100}%)`, opacity: active < 0 ? 0 : 1 }} />
      {cells.map((c) =>
        c === null ? (
          <div key="add" className="grid place-items-center">
            <button type="button" onClick={onCreate} aria-label="Create" className="tab-ball round focus-ring -mt-[18px] grid h-[60px] w-[60px] place-items-center rounded-full text-white"><Plus className="h-[26px] w-[26px]" strokeWidth={2.8} aria-hidden /></button>
          </div>
        ) : c === "menu" ? (
          <button key="menu" type="button" onClick={onMenu} aria-expanded={menuOpen} className={cn(slot, menuOpen ? "text-signal" : "text-ink")}>
            <span className="grid h-7 w-7 place-items-center"><Menu className="h-[25px] w-[25px]" aria-hidden /></span>Menu
          </button>
        ) : (
          <Tab key={c.to} {...c} on={cells.indexOf(c) === active} onGo={onGo} />
        ),
      )}
    </nav>
  );
}

/** The + sheet: things this person may start, their own job first. */
export function CreateSheet({ open, onOpenChange, choices }: { open: boolean; onOpenChange: (v: boolean) => void; choices: CreateChoice[] }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="inset-x-2 bottom-2 max-h-[85dvh] w-auto overflow-y-auto rounded-xl border-0 px-5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 [&>button]:hidden">
        <div aria-hidden className="mx-auto h-1 w-11 rounded-full bg-rule-strong" />
        <SheetTitle className="mt-4 text-[22px] font-extrabold tracking-tight text-ink">Create</SheetTitle>
        <SheetDescription className="text-[15px] text-ink-soft">What do you want to do?</SheetDescription>
        <ul className="mt-2 divide-y divide-rule">
          {choices.map((c, i) => {
            const Icon = iconFor(c.label);
            return (
              <li key={c.label}>
                <Link to={c.to} onClick={() => onOpenChange(false)} className="focus-ring flex min-h-[62px] items-center gap-3.5 rounded-lg py-2.5">
                  <span className={cn("grid h-[42px] w-[42px] shrink-0 place-items-center rounded-lg", i === 0 ? "btn-red bg-signal text-white" : "key text-ink")}><Icon className="h-[21px] w-[21px]" aria-hidden /></span>
                  <span className="min-w-0"><span className="block text-base font-bold leading-snug text-ink">{c.label}</span><span className="block truncate text-sm text-ink-soft">{c.hint}</span></span>
                </Link>
              </li>
            );
          })}
        </ul>
        <button type="button" onClick={() => onOpenChange(false)} className="focus-ring mt-1 min-h-12 w-full rounded-lg text-[15px] font-bold text-ink-soft">Close</button>
      </SheetContent>
    </Sheet>
  );
}

export type SeeAs = { value: string | null; options: { value: string; label: string }[]; set: (v: string | null) => void };

/** The Menu tab: who you are, what you can do, then every page you have. It takes the place of the page, and the bar stays. */
export function PhoneMenu({ groups, groupIcon, name, sub, note, photo, userId, isStaff, actions, settingsTo, accessTo, seeAs, theme, onTheme, onSignOut, onClose }: {
  groups: ShellNavGroup[]; groupIcon: (label: string) => LucideIcon; name: string; sub: string; note: string; photo: string | null; userId: string | null; isStaff: boolean; actions: CreateChoice[];
  settingsTo: string | null; accessTo: string | null; seeAs: SeeAs | null; theme: ThemeMode; onTheme: (m: ThemeMode) => void; onSignOut: () => void; onClose: () => void;
}) {
  const { pathname, search } = useLocation();
  const [q, setQ] = useState("");
  const here = groups.find((g) => g.items.some((i) => itemIsActive(i, pathname, search)))?.label ?? groups[0]?.label;
  const [open, setOpen] = useState<string>(here ?? "");
  const [picking, setPicking] = useState(false);
  const [snow, setSnow] = useState(() => localStorage.getItem("site99:festive-snow") !== "off");
  const term = q.trim().toLowerCase();
  const shown = useMemo(() => groups.map((g) => ({ ...g, items: term ? g.items.filter((i) => `${i.label} ${g.label}`.toLowerCase().includes(term)) : g.items })).filter((g) => g.items.length), [groups, term]);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => { window.scrollTo({ top: 0 }); }, []);
  const row = "focus-ring flex min-h-[60px] w-full items-center gap-3.5 py-2.5 text-left";
  const Line = ({ icon: I, title, hint, onClick, to }: { icon: LucideIcon; title: string; hint: string; onClick?: () => void; to?: string }) => {
    const body = <><I className="h-[22px] w-[22px] shrink-0 text-ink" aria-hidden /><span className="min-w-0 flex-1"><span className="block text-base font-bold leading-snug text-ink">{title}</span><span className="block text-sm text-ink-soft">{hint}</span></span></>;
    return <li>{to ? <Link to={to} onClick={onClose} className={row}>{body}</Link> : <button type="button" onClick={onClick} className={row}>{body}</button>}</li>;
  };
  const h2 = "mb-2.5 mt-6 text-lg font-extrabold tracking-tight text-ink";

  return (
    <div ref={top} className="md:hidden">
      <section aria-label="You" className="hero-ink p-[18px]">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1"><strong className="block text-xl font-extrabold leading-tight">{name}</strong><span className="block text-[15px]">{sub}</span><span className="mt-1.5 block text-sm opacity-85">{note}</span></div>
          {photo && <img src={photo} alt="" className="h-14 w-14 shrink-0 rounded-full object-cover" />}
        </div>
      </section>

      {!!actions.length && (
        <>
          <h2 className={h2}>What you can do</h2>
          <ul className="grid grid-cols-2 gap-2.5">
            {actions.slice(0, 6).map((c, i) => {
              const Icon = iconFor(c.label);
              return (
                <li key={c.label}>
                  <Link to={c.to} onClick={onClose} className="pane focus-ring flex min-h-[124px] flex-col justify-between gap-3.5 rounded-xl p-3.5">
                    <span className={cn("grid h-10 w-10 place-items-center rounded-lg", i === 0 ? "bg-signal text-white" : "bg-paper-sunken text-ink")}><Icon className="h-[21px] w-[21px]" aria-hidden /></span>
                    <span><strong className="block text-[15px] font-bold leading-tight text-ink">{c.label}</strong><span className="mt-0.5 block text-[13px] leading-snug text-ink-soft">{c.hint}</span></span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {seeAs && (
        <>
          <h2 className={h2}>Founder controls</h2>
          <ul className="divide-y divide-rule">
            {accessTo && <Line icon={ShieldCheck} title="People and access" hint="Who can open what" to={accessTo} />}
            <Line icon={Eye} title="See the app as someone else" hint="Check what each position sees" onClick={() => setPicking(true)} />
          </ul>
          <Sheet open={picking} onOpenChange={setPicking}>
            <SheetContent side="bottom" className="inset-x-2 bottom-2 max-h-[85dvh] w-auto overflow-y-auto rounded-xl border-0 px-5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 [&>button]:hidden">
              <div aria-hidden className="mx-auto h-1 w-11 rounded-full bg-rule-strong" />
              <SheetTitle className="mt-4 text-[22px] font-extrabold tracking-tight text-ink">See the app as</SheetTitle>
              <SheetDescription className="text-[15px] text-ink-soft">You see their menu and home, filled with your own records. Only founders have this.</SheetDescription>
              <ul className="mt-2 divide-y divide-rule">{seeAs.options.map((o) => <li key={o.value}><button type="button" aria-pressed={seeAs.value === o.value} onClick={() => { seeAs.set(o.value); setPicking(false); onClose(); }} className="focus-ring flex min-h-14 w-full items-center text-left text-base font-bold text-ink">{o.label}</button></li>)}</ul>
              <button type="button" onClick={() => setPicking(false)} className="focus-ring mt-1 min-h-12 w-full rounded-lg text-[15px] font-bold text-ink-soft">Close</button>
            </SheetContent>
          </Sheet>
        </>
      )}

      <h2 className={h2}>Your pages</h2>
      <input type="search" aria-label="Find a page" placeholder="Find a page" value={q} onChange={(e) => setQ(e.target.value)} className="field min-h-[50px] w-full text-base" />
      <nav aria-label="Menu" className="mt-2.5 grid gap-2.5">
        {shown.map((g) => {
          const isOpen = !!term || open === g.label, Icon = groupIcon(g.label), waiting = g.items.reduce((n, i) => n + (i.badge ?? 0), 0);
          return (
            <section key={g.label} className="pane overflow-hidden rounded-xl px-3.5">
              <h3><button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? "" : g.label)} className="focus-ring flex min-h-[58px] w-full items-center gap-3 text-left text-base font-bold text-ink">
                <Icon className="h-[22px] w-[22px] shrink-0 text-signal" aria-hidden /><span className="min-w-0 flex-1 truncate">{g.label}</span>
                {!isOpen && waiting > 0 && <span className="grid h-[22px] min-w-[22px] place-items-center rounded-[5px] bg-signal px-1.5 text-[13px] font-bold text-white">{countText(waiting)}</span>}
                <span className="num text-sm font-semibold text-ink-soft">{g.items.length}</span><ChevronDown className={cn("h-5 w-5 text-ink-soft transition-transform", isOpen && "rotate-180")} aria-hidden />
              </button></h3>
              {isOpen && <ul className="divide-y divide-rule border-t border-rule">{g.items.map((i) => { const on = itemIsActive(i, pathname, search), ItemIcon = i.icon; return (
                <li key={i.to + i.label}><Link to={i.to} onClick={onClose} aria-current={on ? "page" : undefined} className={cn("focus-ring flex min-h-[50px] items-center gap-3 pl-[30px] text-[15px] font-semibold", on ? "text-signal" : "text-ink")}>{ItemIcon && <ItemIcon className={cn("h-[18px] w-[18px] shrink-0", !on && "text-ink-soft")} aria-hidden />}<span className="min-w-0 flex-1 truncate">{i.label}</span>{!!i.badge && <span className="grid h-[22px] min-w-[22px] place-items-center rounded-[5px] bg-signal px-1.5 text-[13px] font-bold text-white">{countText(i.badge)}</span>}</Link></li>
              ); })}</ul>}
            </section>
          );
        })}
        {!shown.length && <p className="pane rounded-xl p-5 text-[15px] text-ink-soft">No page called “{q.trim()}”.</p>}
      </nav>

      <h2 className={h2}>This app</h2>
      <ul className="divide-y divide-rule">
        {settingsTo && <Line icon={Settings2} title="My settings" hint="Name, photo, alerts and password" to={settingsTo} />}
        <li className="flex min-h-[60px] flex-wrap items-center gap-3 py-2.5">
          <span id="phone-look" className="min-w-0 flex-1 text-base font-bold text-ink">Appearance</span>
          <span role="group" aria-labelledby="phone-look" className="flex gap-1.5">{(["light", "dark", "system"] as ThemeMode[]).map((m) => <button key={m} type="button" aria-pressed={theme === m} onClick={() => onTheme(m)} className={cn("focus-ring min-h-11 rounded-lg px-3 text-sm font-bold", theme === m ? "hero-ink" : "bg-paper-sunken text-ink")}>{m === "system" ? "Auto" : THEME_LABELS[m]}</button>)}</span>
        </li>
        {isFestiveSeason() && <Line icon={Snowflake} title={snow ? "Stop the snow" : "Let it snow"} hint="Only on this phone" onClick={() => { setSnow((v) => !v); window.dispatchEvent(new Event("site99:festive-snow")); }} />}
        {isFestiveSeason() && <Line icon={Gift} title="Open your gift" hint="From Site 99" onClick={() => { onClose(); window.dispatchEvent(new Event("site99:festive-gift")); }} />}
        <Line icon={LogOut} title="Sign out" hint="On this phone only" onClick={onSignOut} />
      </ul>
    </div>
  );
}

export const HomeIcon = Home;
