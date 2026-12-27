import { useMemo, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Gift, Home, LogOut, Menu, Plus, Search, Snowflake, UserCog, X, LayoutDashboard, type LucideIcon } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { isFestiveSeason } from "@/components/festive/Festive";
import { itemIsActive, type CreateChoice, type ShellNavGroup, type ShellNavItem } from "@/lib/shellNav";
import { THEME_LABELS, type ThemeMode } from "@/lib/theme";
import { cn } from "@/lib/utils";

const countText = (n: number) => (n > 99 ? "99+" : String(n));

export type PhoneTabItem = { to: string; label: string; icon: LucideIcon; badge?: number; end?: boolean };

function Tab({ to, label, icon: Icon, badge, end }: PhoneTabItem) {
  const { pathname, search } = useLocation();
  const active = itemIsActive({ to, label, end }, pathname, search);
  return (
    <NavLink
      to={to}
      end={end}
      aria-current={active ? "page" : undefined}
      aria-label={badge ? `${label}, ${badge} waiting` : label}
      className={cn("focus-ring relative flex min-h-[3.75rem] min-w-0 flex-col items-center justify-center gap-1 rounded-[10px] px-0.5 text-xs font-semibold", active ? "text-signal" : "text-ink-soft")}
    >
      <span className="relative">
        <Icon className="h-5 w-5" aria-hidden />
        {!!badge && <span className="tiny absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-signal px-1 text-[10px] font-bold leading-none text-paper">{countText(badge)}</span>}
      </span>
      <span className="max-w-full truncate leading-none">{label}</span>
      {active && <span aria-hidden className="absolute bottom-1 h-0.5 w-5 rounded-full bg-signal" />}
    </NavLink>
  );
}

/** Floating glass bar: Home, a tab, the red +, a tab, Menu. */
export function PhoneTabBar({
  home,
  tabs,
  showCreate,
  onCreate,
  onMenu,
  menuOpen,
}: {
  home: PhoneTabItem;
  tabs: PhoneTabItem[];
  showCreate: boolean;
  onCreate: () => void;
  onMenu: () => void;
  menuOpen: boolean;
}) {
  const [first, ...rest] = tabs;
  const slots = 2 + tabs.length + (showCreate ? 1 : 0);
  return (
    <nav
      aria-label="Quick navigation"
      className="glass tabbar fixed inset-x-2.5 bottom-[calc(0.5rem+env(safe-area-inset-bottom))] z-40 grid items-center px-1 md:hidden"
      style={{ gridTemplateColumns: `repeat(${slots}, minmax(0, 1fr))` }}
    >
      <Tab {...home} />
      {first && <Tab {...first} />}
      {showCreate && (
        <div className="grid place-items-center">
          <button type="button" onClick={onCreate} aria-label="Add something new" className="btn-red tab-plus focus-ring -mt-5 grid h-[3.25rem] w-[3.25rem] place-items-center">
            <Plus className="h-6 w-6" aria-hidden />
          </button>
        </div>
      )}
      {rest.map((t) => <Tab key={t.to} {...t} />)}
      <button
        type="button"
        onClick={onMenu}
        aria-haspopup="dialog"
        aria-expanded={menuOpen}
        className={cn("focus-ring flex min-h-[3.75rem] min-w-0 flex-col items-center justify-center gap-1 rounded-[10px] px-0.5 text-xs font-semibold", menuOpen ? "text-signal" : "text-ink-soft")}
      >
        <Menu className="h-5 w-5" aria-hidden />
        <span className="leading-none">Menu</span>
      </button>
    </nav>
  );
}

/** The + sheet: things this person may create, each opening its existing page. */
export function CreateSheet({ open, onOpenChange, choices }: { open: boolean; onOpenChange: (v: boolean) => void; choices: (CreateChoice & { icon: LucideIcon })[] }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto rounded-t-xl border-0 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] [&>button]:hidden">
        <div className="flex items-center justify-between gap-3">
          <div>
            <SheetTitle className="text-lg font-extrabold tracking-tight text-ink">Add something</SheetTitle>
            <SheetDescription className="text-sm text-ink-soft">Pick what you want to start.</SheetDescription>
          </div>
          <button type="button" onClick={() => onOpenChange(false)} aria-label="Close" className="round focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-paper-sunken"><X className="h-5 w-5" /></button>
        </div>
        <ul className="mt-3 grid gap-2">
          {choices.map((c, i) => (
            <li key={c.to}>
              <Link to={c.to} onClick={() => onOpenChange(false)} className="focus-ring flex min-h-14 items-center gap-3 rounded-xl border border-rule bg-paper-raised px-3 py-2 hover:border-rule-strong">
                <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-lg", i === 0 ? "bg-signal text-paper" : "bg-paper-sunken text-ink-soft")}><c.icon className="h-5 w-5" aria-hidden /></span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-ink">{c.label}</span>
                  <span className="block truncate text-xs text-ink-soft">{c.hint}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </SheetContent>
    </Sheet>
  );
}

/** Full-height phone menu, built from the same groups as the desktop side menu. */
export function PhoneMenuSheet({
  open,
  onOpenChange,
  groups,
  name,
  sub,
  avatar,
  settingsTo,
  theme,
  onTheme,
  onSignOut,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  groups: ShellNavGroup[];
  name: string;
  sub: string;
  avatar: React.ReactNode;
  settingsTo: string | null;
  theme: ThemeMode;
  onTheme: (mode: ThemeMode) => void;
  onSignOut: () => void;
}) {
  const { pathname, search } = useLocation();
  const [q, setQ] = useState("");
  const [snow, setSnow] = useState(() => typeof localStorage !== "undefined" && localStorage.getItem("site99:festive-snow") !== "off");
  const festive = isFestiveSeason();
  const term = q.trim().toLowerCase();
  const shown = useMemo(
    () => groups.map((g) => ({ ...g, items: term ? g.items.filter((i) => i.label.toLowerCase().includes(term) || g.label.toLowerCase().includes(term)) : g.items })).filter((g) => g.items.length),
    [groups, term]
  );
  const close = () => { onOpenChange(false); setQ(""); };
  const row = "focus-ring flex min-h-12 items-center gap-3 rounded-lg px-3 text-sm font-medium";

  const renderItem = (group: string, item: ShellNavItem) => {
    const active = itemIsActive(item, pathname, search);
    const Icon = item.icon ?? LayoutDashboard;
    return (
      <li key={`${group}-${item.to}-${item.label}`}>
        <Link to={item.to} onClick={close} aria-current={active ? "page" : undefined} className={cn(row, "relative", active ? "nav-active text-ink" : "text-ink-soft hover:bg-paper-sunken hover:text-ink")}>
          {active && <span aria-hidden className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-full bg-signal" />}
          <Icon className={cn("h-[18px] w-[18px] shrink-0", active && "text-signal")} aria-hidden />
          <span className="min-w-0 flex-1 truncate">{item.label}</span>
          {!!item.badge && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-signal px-1.5 text-xs font-bold text-paper">{countText(item.badge)}</span>}
        </Link>
      </li>
    );
  };

  return (
    <Sheet open={open} onOpenChange={(v) => (v ? onOpenChange(true) : close())}>
      <SheetContent side="bottom" className="flex h-[100dvh] flex-col gap-0 border-0 p-0 [&>button]:hidden">
        <div className="flex items-center gap-3 px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))]">
          {avatar}
          <div className="min-w-0 flex-1">
            <SheetTitle className="truncate text-base font-extrabold tracking-tight text-ink">{name}</SheetTitle>
            <SheetDescription className="truncate text-xs text-ink-soft">{sub}</SheetDescription>
          </div>
          <button type="button" onClick={close} aria-label="Close menu" className="round focus-ring grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-paper-sunken"><X className="h-5 w-5" /></button>
        </div>
        <div className="relative px-4 pb-2">
          <label htmlFor="phone-menu-search" className="sr-only">Search the menu</label>
          <Search aria-hidden className="pointer-events-none absolute left-7 top-1/2 h-4 w-4 -translate-y-[calc(50%+0.25rem)] text-ink-faint" />
          <input id="phone-menu-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the menu" className="field min-h-11 !pl-10 text-ink" />
        </div>
        <nav aria-label="Menu" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
          {shown.length === 0 && <p className="px-3 py-8 text-center text-sm text-ink-soft">Nothing in your menu matches “{q.trim()}”.</p>}
          {shown.map((g) => (
            <section key={g.label} className="mt-3 first:mt-1">
              <h3 className="px-3 pb-1 text-xs font-semibold text-ink-faint">{g.label}</h3>
              <ul className="grid gap-0.5">{g.items.map((i) => renderItem(g.label, i))}</ul>
            </section>
          ))}
        </nav>
        <div className="rule-t grid gap-1 px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-2">
          {settingsTo && <Link to={settingsTo} onClick={close} className={cn(row, "text-ink-soft hover:bg-paper-sunken hover:text-ink")}><UserCog className="h-[18px] w-[18px]" aria-hidden />Settings</Link>}
          <div className="flex items-center gap-3 px-3 py-1">
            <span id="phone-menu-look" className="text-sm font-medium text-ink-soft">Appearance</span>
            <div role="group" aria-labelledby="phone-menu-look" className="ml-auto inline-flex rounded-lg border border-rule bg-paper-sunken p-1">
              {(["light", "dark", "system"] as ThemeMode[]).map((m) => (
                <button key={m} type="button" aria-pressed={theme === m} onClick={() => onTheme(m)} className={cn("focus-ring min-h-9 rounded-md px-2.5 text-xs font-semibold", theme === m ? "seg-thumb border text-ink" : "text-ink-soft")}>
                  {m === "system" ? "Auto" : THEME_LABELS[m]}
                </button>
              ))}
            </div>
          </div>
          {festive && (
            <div className="grid grid-cols-2 gap-1">
              <button type="button" onClick={() => { setSnow((v) => !v); window.dispatchEvent(new Event("site99:festive-snow")); }} className={cn(row, "text-ink-soft hover:bg-paper-sunken hover:text-ink")}><Snowflake className="h-[18px] w-[18px]" aria-hidden />{snow ? "Stop the snow" : "Let it snow"}</button>
              <button type="button" onClick={() => { close(); window.dispatchEvent(new Event("site99:festive-gift")); }} className={cn(row, "text-ink-soft hover:bg-paper-sunken hover:text-ink")}><Gift className="h-[18px] w-[18px]" aria-hidden />Open your gift</button>
            </div>
          )}
          <button type="button" onClick={onSignOut} className={cn(row, "text-ink-soft hover:bg-paper-sunken hover:text-ink")}><LogOut className="h-[18px] w-[18px]" aria-hidden />Sign out</button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export const HomeIcon = Home;
