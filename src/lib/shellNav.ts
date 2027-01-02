/** Shared menu shapes and phone bar rules. Phone and desktop both read the same groups. */
import type { LucideIcon } from "lucide-react";

export type ShellNavItem = { to: string; label: string; end?: boolean; icon?: LucideIcon; badge?: number; /** A small heading above this item, for long sections. */ head?: string };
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
  ["Content", ["/app/plans", "/app/content", "/app/videos", "/app/performance", "/app/shoots", "/app/equipment"]],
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
  "/app/videos": "Finished work",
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
const PIPELINE: PhoneTab = { to: "/app/content", label: "Pipeline" };
const CALENDAR: PhoneTab = { to: "/app/calendar", label: "Calendar" };
const MONEY: PhoneTab = { to: "/app/finance", label: "Money" };

/** The tabs either side of the + for each position, as designed. First match wins. */
const TABS_BY_ROLE: { roles: string[]; tabs: [PhoneTab, PhoneTab] }[] = [
  { roles: ["founder", "managing_director"], tabs: [PIPELINE, MONEY] },
  { roles: ["operations_manager"], tabs: [PIPELINE, { to: "/app/finance/requests", label: "Requests" }] },
  { roles: ["finance_ops"], tabs: [{ to: "/app/finance/cashbook", label: "Cashbook" }, { to: "/app/finance/payments", label: "Pay" }] },
  { roles: ["sales_head"], tabs: [{ to: "/app/sales?tab=opportunities", label: "Deals" }, { to: "/app/legal/contracts", label: "Contracts" }] },
  { roles: ["strategist"], tabs: [{ to: "/app/strategy", label: "Strategy" }, CALENDAR] },
  { roles: ["talent_director"], tabs: [{ to: "/app/talent/roster", label: "Roster" }, { to: "/app/talent/bookings", label: "Bookings" }] },
  { roles: ["creative_director", "creative", "designer", "communications", "talent"], tabs: [CALENDAR, PIPELINE] },
  { roles: ["client_relations"], tabs: [CALENDAR, { to: "/app/relations", label: "Clients" }] },
  { roles: ["legal"], tabs: [{ to: "/app/legal/contracts", label: "Contracts" }, TODO] },
  // Last on purpose: someone who is also an administrator keeps the bar for their own job.
  { roles: ["admin"], tabs: [PIPELINE, MONEY] },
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

/** Everything the + button and the menu tiles can start. */
const DO = {
  approveVideos: { to: "/app/videos?show=approve", label: "Approve content", hint: "Look, then say yes or no" },
  approveMoney: { to: "/app/approvals", label: "Approve money", hint: "Requests waiting for you" },
  upload: { to: "/app/videos?upload=1", label: "Upload finished work", hint: "It goes for approval" },
  post: { to: "/app/videos?show=ready", label: "Post content", hint: "Everything ready to go out" },
  todo: { to: "/app/todo?new=1", label: "New to-do", hint: "With a reminder" },
  idea: { to: "/app/content?new=1", label: "New content", hint: "Video, poster, carousel, photos" },
  plan: { to: "/app/plans?new=1", label: "New plan or board", hint: "Vision board or content plan" },
  shoot: { to: "/app/shoots", label: "Run a shoot day", hint: "Tick shots, log spending" },
  ask: { to: "/app/finance/requests?new=1", label: "Ask for money", hint: "A founder approves" },
  log: { to: "/app/finance/cashbook?new=1", label: "Log an entry", hint: "Money in or out" },
  pay: { to: "/app/finance/payments", label: "Pay a bill", hint: "What is approved to pay" },
  receipt: { to: "/app/finance/cashbook?show=norec", label: "Scan a receipt", hint: "Pick the payment it belongs to" },
  invoice: { to: "/app/finance/invoices", label: "New invoice", hint: "Opens the invoice page" },
  leads: { to: "/app/sales?tab=leads", label: "Answer new leads", hint: "People who wrote to us" },
  deal: { to: "/app/sales?tab=opportunities&new=1", label: "New deal", hint: "Someone wants to work with us" },
  contract: { to: "/app/legal/contracts?scan=1", label: "Scan a contract", hint: "Take a photo, it becomes a PDF" },
  booking: { to: "/app/talent/bookings", label: "Book talent", hint: "Opens Bookings" },
  strategy: { to: "/app/strategy", label: "Set targets", hint: "Opens Strategy" },
  assign: { to: "/app/work", label: "Assign work", hint: "Give someone a clear job" },
  calendar: { to: "/app/calendar", label: "Add to the calendar", hint: "Opens the Calendar" },
} satisfies Record<string, CreateChoice>;
type Do = keyof typeof DO;
const DO_BY_ROLE: { roles: string[]; first: Do[] }[] = [
  { roles: ["founder", "managing_director"], first: ["approveVideos", "approveMoney", "upload", "post", "todo", "idea", "shoot", "plan", "ask"] },
  { roles: ["operations_manager"], first: ["upload", "todo", "post", "idea", "shoot", "assign", "ask"] },
  { roles: ["finance_ops"], first: ["log", "pay", "todo", "receipt", "invoice", "ask"] },
  { roles: ["sales_head"], first: ["leads", "deal", "plan", "todo", "contract", "ask", "calendar"] },
  { roles: ["strategist"], first: ["strategy", "plan", "idea", "todo", "calendar", "ask"] },
  { roles: ["talent_director"], first: ["booking", "todo", "idea", "calendar", "ask"] },
  { roles: ["communications", "client_relations"], first: ["upload", "post", "todo", "idea", "shoot", "ask"] },
  { roles: ["creative_director", "creative", "designer", "talent"], first: ["upload", "idea", "plan", "todo", "shoot", "ask"] },
  { roles: ["legal"], first: ["contract", "todo", "calendar", "ask"] },
  { roles: ["admin"], first: ["approveVideos", "approveMoney", "upload", "post", "todo", "idea", "shoot", "ask"] },
];
const ANYONE: Do[] = ["todo", "ask", "calendar"];

const CLIENT_CREATE: CreateChoice[] = [
  { to: "/portal/ideas", label: "Send an idea", hint: "A link or a sentence" },
  { to: "/portal/calendar", label: "Approve posts", hint: "See what is waiting for you" },
  { to: "/portal/work", label: "Download your work", hint: "Before they are deleted" },
  { to: "/portal/documents", label: "My contract", hint: "Read it or send the signed copy" },
  { to: "/portal/chat", label: "Ask your team", hint: "Send a message" },
];
const TALENT_CREATE: CreateChoice[] = [
  { to: "/talent-portal/bookings", label: "My bookings", hint: "Dates, places and pay" },
  { to: "/talent-portal/contracts", label: "My agreements", hint: "Read what you signed" },
  { to: "/talent-portal/earnings", label: "My earnings", hint: "Paid and waiting" },
  { to: "/talent-portal/campaigns", label: "Campaign results", hint: "How your posts did" },
];

/** What the + button and the menu tiles offer, the person's own job first. Only pages their menu shows. */
export function createChoices(groups: ShellNavGroup[], who: "staff" | "client" | "talent" | "other", roles: string[] = []): CreateChoice[] {
  const mine = DO_BY_ROLE.find((r) => r.roles.some((x) => roles.includes(x)))?.first ?? ANYONE;
  const list: CreateChoice[] = who === "staff" ? mine.map((k) => DO[k]) : who === "client" ? CLIENT_CREATE : who === "talent" ? TALENT_CREATE : [];
  return list.filter((c) => menuAllows(groups, c.to));
}
