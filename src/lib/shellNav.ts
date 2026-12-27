/** Shared menu shapes and phone bar rules. Phone and desktop both read the same groups. */
import type { LucideIcon } from "lucide-react";

export type ShellNavItem = { to: string; label: string; end?: boolean; icon?: LucideIcon; badge?: number };
export type ShellNavGroup = { label: string; items: ShellNavItem[] };

export function itemIsActive(item: ShellNavItem, pathname: string, search: string) {
  const [itemPath, itemQuery] = item.to.split("?");
  return itemQuery
    ? pathname === itemPath && search.includes(itemQuery)
    : item.end
    ? pathname === item.to && (!item.to.startsWith("/app/system-admin") || !search)
    : pathname.startsWith(item.to);
}

/** The menu item for the page that is open, the most exact one when several match. */
export function currentItem(groups: ShellNavGroup[], pathname: string, search: string): ShellNavItem | null {
  let best: ShellNavItem | null = null;
  for (const g of groups) for (const i of g.items) {
    if (itemIsActive(i, pathname, search) && (!best || i.to.length > best.to.length)) best = i;
  }
  return best;
}

const pathOf = (to: string) => to.split("?")[0];

/** A page counts as allowed only when the desktop menu shows it. */
export function menuAllows(groups: ShellNavGroup[], to: string): boolean {
  const want = pathOf(to);
  return groups.some((g) => g.items.some((i) => pathOf(i.to) === want));
}

/* ---- the menu as designed: the same pages a person already has, grouped by the work they belong to ---- */
const PLACE: [string, string[]][] = [
  ["My day", ["/app", "/app/todo", "/app/calendar", "/app/chat", "/app/approvals"]],
  ["Clients", ["/app/residents", "/app/website-requests", "/app/relations*"]],
  ["Team space", ["/app/work", "/app/briefs", "/app/announcements", "/app/kpi", "/app/kpi/desk", "/app/sops", "/app/settings", "/app/whats-new"]],
  ["Content", ["/app/content", "/app/videos", "/app/shoots", "/app/equipment"]],
  ["Strategy", ["/app/strategy*"]],
  ["Sales", ["/app/sales*"]],
  ["Talent and campaigns", ["/app/talent*"]],
  ["Legal", ["/app/legal*"]],
  ["Finance", ["/app/finance*"]],
  ["Management", ["/app/ops*"]],
  ["Events and website", ["/app/events", "/app/scan", "/app/site"]],
  ["System", ["/app/system-admin*"]],
];
const RENAME: Record<string, string> = {
  "/app/content": "Content pipeline",
  "/app/relations": "Client Relations",
  "/app/relations/followups": "Client follow-ups",
  "/app/relations/renewals": "Client renewals",
  "/app/finance/filing": "Tax",
  "/app/system-admin": "System administration",
};
/** The section that matters most for each job sits right under My day. */
const FIRST: [string[], string][] = [
  [["founder", "managing_director"], "Clients"],
  [["finance_ops"], "Finance"],
  [["sales_head"], "Sales"],
  [["operations_manager", "hr"], "Management"],
  [["strategist"], "Strategy"],
  [["creative", "designer", "talent", "creative_director", "communications"], "Content"],
  [["legal"], "Legal"],
  [["event_manager", "scanner", "site_editor"], "Events and website"],
];

export function designMenu(groups: ShellNavGroup[], roles: string[]): ShellNavGroup[] {
  const left = groups.flatMap((g) => g.items).filter((i) => !i.to.startsWith("/app/sops?"));
  const out: ShellNavGroup[] = PLACE.map(([label, paths]) => {
    const items: ShellNavItem[] = [];
    for (const p of paths) {
      const base = p.replace("*", "");
      for (let k = 0; k < left.length; ) {
        const path = pathOf(left[k].to);
        if (path === base || (p.endsWith("*") && path.startsWith(`${base}/`))) items.push(...left.splice(k, 1).map((i) => ({ ...i, label: RENAME[i.to] ?? i.label })));
        else k++;
      }
    }
    return { label, items };
  });
  // Anything new that nobody placed yet still shows, so no page can disappear.
  if (left.length) out.push({ label: "More", items: left });
  const lead = FIRST.find(([r]) => r.some((x) => roles.includes(x)))?.[1];
  const [day, ...rest] = out.filter((g) => g.items.length);
  if (!day) return [];
  return [day, ...rest.filter((g) => g.label === lead), ...rest.filter((g) => g.label !== lead)];
}

/** Pages whose name or section contains the words typed. */
export function findPages(groups: ShellNavGroup[], q: string, max = 8) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return groups
    .flatMap((g) => g.items.map((i) => ({ ...i, group: g.label })))
    .map((i) => ({ i, hay: `${i.label} ${i.group}`.toLowerCase(), name: i.label.toLowerCase() }))
    .filter((x) => words.every((w) => x.hay.includes(w)))
    .sort((a, b) => Number(b.name.startsWith(words[0])) - Number(a.name.startsWith(words[0])))
    .slice(0, max)
    .map((x) => x.i);
}

export type PhoneTab = { to: string; label: string };

const TODO: PhoneTab = { to: "/app/todo", label: "To-Do" };
const CHAT: PhoneTab = { to: "/app/chat", label: "Chat" };
const CONTENT: PhoneTab = { to: "/app/content", label: "Content" };

/** The two middle tabs for each position, first match wins. */
const TABS_BY_ROLE: { roles: string[]; tabs: [PhoneTab, PhoneTab] }[] = [
  { roles: ["founder", "managing_director"], tabs: [CONTENT, { to: "/app/finance", label: "Finance" }] },
  { roles: ["operations_manager"], tabs: [CONTENT, { to: "/app/finance/requests", label: "Requests" }] },
  { roles: ["finance_ops"], tabs: [{ to: "/app/finance/cashbook", label: "Cashbook" }, { to: "/app/finance/payments", label: "Payments" }] },
  { roles: ["sales_head"], tabs: [{ to: "/app/sales?tab=opportunities", label: "Deals" }, { to: "/app/legal/contracts", label: "Contracts" }] },
  { roles: ["strategist"], tabs: [{ to: "/app/strategy", label: "Strategy" }, TODO] },
  { roles: ["talent_director"], tabs: [{ to: "/app/talent", label: "Talent" }, TODO] },
  { roles: ["creative_director", "creative", "designer", "communications", "talent"], tabs: [CONTENT, TODO] },
  { roles: ["client_relations"], tabs: [{ to: "/app/relations", label: "Clients" }, TODO] },
  { roles: ["legal"], tabs: [{ to: "/app/legal/contracts", label: "Contracts" }, TODO] },
  // Last on purpose: someone who is also an administrator keeps the bar for their own job.
  { roles: ["admin"], tabs: [CONTENT, { to: "/app/finance", label: "Finance" }] },
];

/**
 * Staff phone tabs. Only pages the menu shows are offered; anything else falls back to To-Do, then Chat.
 */
export function pickPhoneTabs(roles: string[], groups: ShellNavGroup[]): PhoneTab[] {
  const rule = TABS_BY_ROLE.find((r) => r.roles.some((role) => roles.includes(role)));
  const out: PhoneTab[] = [];
  const push = (t: PhoneTab) => {
    if (out.length < 2 && menuAllows(groups, t.to) && !out.some((o) => pathOf(o.to) === pathOf(t.to))) out.push(t);
  };
  (rule?.tabs ?? []).forEach(push);
  push(TODO);
  push(CHAT);
  return out;
}

export type CreateChoice = { to: string; label: string; hint: string };

const STAFF_CREATE: CreateChoice[] = [
  { to: "/app/todo?new=1", label: "Add a to-do", hint: "Your own, with a day and a reminder" },
  { to: "/app/work", label: "Assign work", hint: "Give someone a clear job" },
  { to: "/app/finance/requests", label: "Ask for money", hint: "Opens Requests" },
  { to: "/app/content", label: "Add a content idea", hint: "Opens the Content pipeline" },
  { to: "/app/shoots", label: "Plan a shoot day", hint: "Opens Shoot days" },
  { to: "/app/sales?tab=opportunities", label: "Add a deal", hint: "Opens Sales" },
  { to: "/app/legal/contracts?scan=1", label: "Scan a contract", hint: "Take a photo, it becomes a PDF" },
  { to: "/app/finance/cashbook?show=norec", label: "Scan a receipt", hint: "Pick the payment it belongs to" },
  { to: "/app/finance/cashbook", label: "Log a cashbook entry", hint: "Opens the Cashbook" },
  { to: "/app/finance/invoices", label: "Raise an invoice or bill", hint: "Opens Invoices" },
  { to: "/app/calendar", label: "Add to the calendar", hint: "Opens the Calendar" },
];
const CLIENT_CREATE: CreateChoice[] = [
  { to: "/portal/ideas", label: "Share an idea", hint: "Tell us what you would like made" },
  { to: "/portal/chat", label: "Message the team", hint: "Opens Chat" },
];

/** What the + button offers: only things whose page this person's menu shows. */
export function createChoices(groups: ShellNavGroup[], who: "staff" | "client" | "other"): CreateChoice[] {
  const list = who === "staff" ? STAFF_CREATE : who === "client" ? CLIENT_CREATE : [];
  return list.filter((c) => menuAllows(groups, c.to));
}
