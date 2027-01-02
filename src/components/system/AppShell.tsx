import { APP_VERSION } from "@/lib/version";
import { ReactNode, createContext, useContext, useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import {
  Building2,
  Archive,
  Coins,
  ReceiptText,
  LayoutDashboard,
  CalendarDays,
  ScanLine,
  PenSquare,
  Users,
  Handshake,
  Scale,
  Clapperboard, FileCheck2, Film, Hash, SquarePlay,
  TrendingUp,
  Inbox,
  Wallet,
  Settings2,
  Camera,
  Package,
  LogOut,
  BookOpen,
  BookMarked,
  HandCoins,
  Banknote,
  ChevronLeft,
  Landmark,
  PieChart,
  FileText,
  Lightbulb,
  BarChart3,
  FolderUp,
  Search,
  ShieldCheck,
  Gauge,
  CalendarClock,
  Megaphone,
  UserCog,
  Target,
  Workflow,
  Compass,
  BadgeCheck,
  ListChecks,
  MessageCircle,
  Network,
  Activity,
  ClipboardList,
  HeartHandshake,
  PhoneCall,
  RefreshCw,
  Star,
  UserPlus,
  Sparkles,
  Calculator,
  ChevronDown,
  Plus,
  type LucideIcon,
  LayoutGrid,
} from "lucide-react";
import { useCanPlan } from "@/hooks/usePlans";
import { useCanPerform } from "@/hooks/useCanPerform";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import NotificationBell from "@/components/system/NotificationBell";
import HelpButton from "@/components/system/HelpButton";
import useActivityTracker from "@/hooks/useActivityTracker";
import {
  ThemeMode,
  readTheme,
  setTheme,
  onThemeChange,
  applyThemeClasses,
  resolveTheme,
  savedTheme,
} from "@/lib/theme";
import { SALES_PAGES, type SalesPageKey } from "@/lib/salesPages";
import { createChoices, currentItem, designMenu, findPages, menuAllows, pickPhoneTabs, type PhoneTab, type ShellNavGroup, type ShellNavItem } from "@/lib/shellNav";
import { CreateSheet, HomeIcon, PhoneMenu, PhoneTabBar, type PhoneTabItem } from "@/components/system/PhoneShell";

import { ROLE_LABELS, useMyRoles, type StaffRole } from "@/hooks/useMyRoles";
import { useStrategyWaiting } from "@/hooks/useStrategyWaiting";
import { useApprovalsWaiting } from "@/hooks/useApprovalsWaiting";
import { useTodo } from "@/hooks/useTodo";
import { useChatUnread } from "@/hooks/useChatUnread";
import { useCommunicationUnread } from "@/hooks/useCommunicationUnread";
import logo from "@/assets/site99-logo-menu.png";
import logoDark from "@/assets/site99-logo-menu-dark.png";

import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import UploadPill from "@/components/content/UploadPill";
import ChatBanner from "@/components/chat/ChatBanner";
import { Avatar, useMyPhoto } from "@/components/system/MyAvatar";
import { ShellTitle } from "@/components/system/shellTitle";
import AccessLoading from "@/components/system/AccessLoading";
import { Ctx as ClientAppCtx } from "@/components/client/ctx";
import ClientChatFrame from "@/components/client/ClientChatFrame";

export type { ShellNavItem } from "@/lib/shellNav";

function useNavGroups(nav?: ShellNavItem[]): ShellNavGroup[] {
  const { isStaff, isClient, talentId, departments, canScan, isLeadership, canSeeFinance, canAssignWork, has, userId: peopleUid, roles, positions, viewRole } = useMyRoles();
  const canPlan = useCanPlan(), canPerform = useCanPerform();
  const [canPeople, setCanPeople] = useState(false);
  useEffect(() => {
    if (!peopleUid || !isStaff) return;
    supabase.rpc("can_view_people" as never, { _u: peopleUid } as never).then(({ data }) => setCanPeople(Boolean(data)));
  }, [peopleUid, isStaff]);
  const strategyWaiting = useStrategyWaiting(isLeadership);
  const approvalsWaiting = useApprovalsWaiting();
  const { items: todoItems } = useTodo();
  const chatUnread = useChatUnread();
  const communicationUnread = useCommunicationUnread();

  if (nav) return [{ label: "Menu", items: nav }];

  if (talentId && !isStaff && !isClient) {
    return [
      {
        label: "Talent portal",
        items: [
          { to: "/talent-portal", label: "Overview", end: true, icon: LayoutDashboard },
          { to: "/talent-portal/bookings", label: "Bookings", icon: Camera },
          { to: "/talent-portal/contracts", label: "Contracts & releases", icon: FileText },
          { to: "/talent-portal/earnings", label: "Earnings", icon: Wallet },
          { to: "/talent-portal/campaigns", label: "Campaign results", icon: TrendingUp },
        ],
      },
    ];
  }

  if (isClient && !isStaff) {
    return [
      {
        label: "Your portal",
        items: [
          { to: "/portal", label: "Dashboard", end: true, icon: LayoutDashboard },
          { to: "/portal/calendar", label: "Calendar", icon: CalendarDays },
          { to: "/portal/plan", label: "Your plan", icon: Target },
          { to: "/portal/shoots", label: "Shoot days", icon: Camera },
          { to: "/portal/money", label: "Money", icon: Wallet },
          { to: "/portal/ideas", label: "Ideas", icon: Lightbulb },
          { to: "/portal/results", label: "Results", icon: BarChart3 },
          { to: "/portal/files", label: "Files", icon: FolderUp },
          { to: "/portal/chat", label: "Chat", icon: MessageCircle, badge: chatUnread },
        ],
      },
    ];
  }

  if (!isStaff) return [];

  const groups: ShellNavGroup[] = [
    {
      label: "Overview",
      items: [
        { to: "/app", label: "Dashboard", end: true, icon: LayoutDashboard },
          { to: "/app/todo", label: "To-Do", icon: ListChecks, badge: todoItems.length },
          ...(canAssignWork ? [{ to: "/app/work", label: "Work", icon: ClipboardList } as ShellNavItem] : []),
          { to: "/app/kpi", label: "My KPI", icon: Gauge, end: true },
          ...(has("founder", "managing_director", "operations_manager", "hr", "finance_ops") ? [{ to: "/app/kpi/desk", label: "KPI desk", icon: Gauge } as ShellNavItem] : []),
          { to: "/app/chat", label: "Chat", icon: MessageCircle, badge: chatUnread },
          { to: "/app/briefs", label: "Briefs", icon: FileText, badge: communicationUnread.briefs },
          { to: "/app/announcements", label: "Announcements", icon: Megaphone, badge: communicationUnread.announcements },
        { to: "/app/approvals", label: "Approvals", icon: BadgeCheck, badge: approvalsWaiting },
        { to: "/app/calendar", label: "Calendar", icon: CalendarDays },
        { to: "/app/sops", label: "SOP Library", icon: BookMarked, end: true },
        { to: "/app/settings", label: "My settings", icon: UserCog },
        { to: "/app/whats-new", label: `What's new · v${APP_VERSION}`, icon: Sparkles },
      ],
    },

  ];

  const dept: ShellNavItem[] = [];
  if (departments.content && canPlan) dept.push({ to: "/app/plans", label: "Plans and boards", icon: LayoutGrid });
  if (departments.content) dept.push({ to: "/app/content", label: "Content Pipeline", icon: Clapperboard }, { to: "/app/videos", label: "Finished work", icon: Film });
  if (departments.content && canPerform) dept.push({ to: "/app/performance", label: "Performance", icon: Activity });
  if (departments.content && has("admin", "founder", "managing_director", "operations_manager", "creative", "talent", "communications", "designer", "creative_director")) dept.push({ to: "/app/shoots", label: "Shoot days", icon: Camera });
  if (departments.clients) dept.push({ to: "/app/residents", label: "Residents", icon: Handshake });
  // Sales reads the same requests on its Leads page.
  if (!departments.sales && has("operations_manager", "site_editor")) dept.push({ to: "/app/website-requests", label: "Website requests", icon: Inbox });
  if (departments.site) dept.push({ to: "/app/site", label: "Site editing", icon: PenSquare });
  if (dept.length) groups.push({ label: "Departments", items: dept });
  if (departments.sales) groups.push({ label: "Sales", items: SALES_PAGES.map((x) => ({ to: `/app/sales?tab=${x.key}`, label: x.label, icon: SALES_ICONS[x.key] })) });

  if (has("admin")) {
    groups.push({
      label: "System administration",
      items: [
        { to: "/app/system-admin", label: "Overview & people", end: true, icon: Network },
        { to: "/app/system-admin?tab=activity", label: "Activity trail", icon: Activity },
        { to: "/app/system-admin?tab=responsibilities", label: "Responsibilities", icon: Users },
        { to: "/app/system-admin?tab=dashboards", label: "Dashboards", icon: Gauge },
        { to: "/app/system-admin?tab=workflows", label: "Workflow editor", icon: Workflow },
        { to: "/app/system-admin?tab=versions", label: "Versions & publishing", icon: BadgeCheck },
        { to: "/app/system-admin?tab=audit", label: "Audit & health", icon: ShieldCheck }, { to: "/app/sops?dept=system", label: "SOPs", icon: BookMarked }
      ],
    });
  }

  const legal: ShellNavItem[] = departments.legal
    ? [
        { to: "/app/legal", label: "Overview", end: true, icon: Scale },
        { to: "/app/legal/contracts", label: "Contracts", icon: FileText },
        { to: "/app/legal/partnerships", label: "Partnerships", icon: Handshake },
        { to: "/app/legal/documents", label: "Documents", icon: BookOpen },
        { to: "/app/legal/compliance", label: "Compliance", icon: ShieldCheck }, { to: "/app/sops?dept=legal", label: "SOPs", icon: BookMarked }
      ]
    : [];
  if (legal.length) groups.push({ label: "Legal", items: legal });

  if (departments.talent) groups.push({
    label: "Talent & Campaigns",
    items: [
      { to: "/app/talent", label: "Overview", end: true, icon: Sparkles },
      { to: "/app/talent/roster", label: "Roster", icon: Users },
      { to: "/app/talent/bookings", label: "Bookings", icon: CalendarDays },
      { to: "/app/talent/contracts", label: "Contracts & releases", icon: FileText },
      { to: "/app/talent/campaigns", label: "Campaigns", icon: Megaphone },
      { to: "/app/talent/forecasts", label: "Forecasts", icon: Calculator }, { to: "/app/sops?dept=talent", label: "SOPs", icon: BookMarked }
    ],
  });

  if (departments.relations) groups.push({
    label: "Client Relations",
    items: [
      { to: "/app/relations", label: "Overview", end: true, icon: HeartHandshake },
      { to: "/app/relations/onboarding", label: "Onboarding", icon: UserPlus },
      { to: "/app/relations/log", label: "Contact log", icon: PhoneCall },
      { to: "/app/relations/followups", label: "Follow-ups", icon: ListChecks },
      { to: "/app/relations/renewals", label: "Renewals", icon: RefreshCw },
      { to: "/app/relations/feedback", label: "Feedback", icon: Star }, { to: "/app/sops?dept=relations", label: "SOPs", icon: BookMarked }
    ],
  });

  if (has("admin", "founder", "managing_director", "strategist", "creative_director", "sales_head")) groups.push({
    label: "Strategy",
    items: [
      { to: "/app/strategy", label: "Overview", end: true, icon: Compass },
      { to: "/app/strategy/map", label: "Map builder", icon: Workflow },
      { to: "/app/strategy/goals", label: "Goals & targets", icon: Target },
      { to: "/app/strategy/approvals", label: "Approvals", icon: BadgeCheck, badge: strategyWaiting }, { to: "/app/sops?dept=strategy", label: "SOPs", icon: BookMarked }
    ],
  });

  const ops: ShellNavItem[] = departments.ops
    ? [
        { to: "/app/ops", label: "Overview", end: true, icon: Settings2 },
        { to: "/app/ops/people", label: "People", icon: Users },
        { to: "/app/ops/workload", label: "Workload", icon: Gauge },
        { to: "/app/ops/deadlines", label: "Deadlines", icon: CalendarClock },
        { to: "/app/ops/report", label: "Weekly report", icon: FileText },
        { to: "/app/ops/announcements", label: "Announcements", icon: Megaphone },
        { to: "/app/equipment", label: "Equipment", icon: Package }, { to: "/app/sops?dept=ops", label: "SOPs", icon: BookMarked }
      ]
    : [];
  if (ops.length) groups.push({ label: "Management", items: ops });
  else if (canPeople) groups.push({ label: "People", items: [{ to: "/app/ops/people", label: "People", icon: Users }] });

  const winding: ShellNavItem[] = [];
  if (departments.events) winding.push({ to: "/app/events", label: "Events", icon: CalendarDays });
  if (canScan) winding.push({ to: "/app/scan", label: "Gate scanner", icon: ScanLine });
  const money = canSeeFinance || isLeadership;
  const finance: ShellNavItem[] = money
    ? [
        { to: "/app/finance", label: "Overview", end: true, icon: Wallet },
        { to: "/app/finance/cashbook", label: "Cashbook", icon: BookOpen },
        { to: "/app/finance/requests", label: "Requests", icon: HandCoins, head: "Paying out" },
        { to: "/app/finance/payments", label: "Payments", icon: Banknote },
        { to: "/app/finance/monthly", label: "Monthly bills", icon: CalendarDays },
        { to: "/app/finance/production-fund", label: "Production fund", icon: Clapperboard },
        { to: "/app/finance/invoices", label: "Invoices", icon: ReceiptText, head: "Getting paid" },
        { to: "/app/finance/accounts", label: "Accounts", icon: Landmark, head: "Keeping it right" },
        { to: "/app/finance/match", label: "Match a statement", icon: FileCheck2 },
        { to: "/app/finance/budgets", label: "Budgets", icon: PieChart },
        { to: "/app/finance/loans", label: "Loans", icon: Coins },
        { to: "/app/finance/reports", label: "Reports", icon: BarChart3, head: "Reporting" },
        { to: "/app/finance/filing", label: "Filing", icon: FolderUp },
        { to: "/app/finance/projections", label: "Projections", icon: TrendingUp },
        { to: "/app/finance/lookup", label: "Look up", icon: Search },
        { to: "/app/finance/office", label: "Finance office", icon: Building2, head: "Set up" },
        { to: "/app/finance/old-sheet", label: "Old sheet archive", icon: Archive },
        { to: "/app/sops?dept=finance", label: "SOPs", icon: BookMarked }
      ]
    : [...(has("creative_director", "strategist") ? [{ to: "/app/finance/production-fund", label: "Production fund", icon: HandCoins }] : []), { to: "/app/finance/requests", label: "Requests", icon: HandCoins }, { to: "/app/sops?dept=finance", label: "SOPs", icon: BookMarked }];
  groups.push({ label: "Finance", items: finance });

  if (winding.length) groups.push({ label: "Winding down", items: winding });

  // What a person sees is decided above; this only arranges it. Their job leads, not that they are also an administrator.
  return designMenu(groups, viewRole ? [viewRole] : positions.length ? positions : roles);
}


const SALES_ICONS: Record<SalesPageKey, LucideIcon> = {
  overview: TrendingUp, leads: UserPlus, opportunities: Target, followups: PhoneCall, offers: FileText, renewals: RefreshCw, partnerships: Handshake, reports: BarChart3,
};

const TAB_ICON: Record<string, LucideIcon> = { Pipeline: Clapperboard, Posts: SquarePlay, Money: Banknote, Pay: Banknote, Cashbook: Hash, Results: BarChart3, Earnings: Banknote, Deals: Target, Requests: HandCoins, Bookings: CalendarDays, Roster: Users };
const SEE_AS: StaffRole[] = ["operations_manager", "finance_ops", "sales_head", "strategist", "creative", "communications", "client_relations", "talent_director", "talent", "legal", "hr"];

const GROUP_ICONS: Record<string, LucideIcon> = {
  "My day": HomeIcon, Clients: Users, "Team space": MessageCircle, Content: Clapperboard, Strategy: Target, Sales: TrendingUp, "Talent and campaigns": Star,
  Legal: Scale, Finance: Wallet, Management: Settings2, "Events and website": CalendarDays, System: ShieldCheck, "Your portal": HomeIcon, "Talent portal": Star,
};

const SIDEBAR_SCROLL_KEY = "site99:sidebar-scroll";
const SIDEBAR_GROUPS_KEY = "site99:sidebar-groups";

function readOpenGroups(): Record<string, boolean> {
  try {
    return JSON.parse(sessionStorage.getItem(SIDEBAR_GROUPS_KEY) || "{}") as Record<string, boolean>;
  } catch {
    return {};
  }
}

const countText = (n: number) => (n > 99 ? "99+" : String(n));

function ShellSidebar({ groups, compact = false, homeTo }: { groups: ShellNavGroup[]; compact?: boolean; homeTo: string }) {
  const { state, isMobile, setOpen: setWide } = useSidebar();
  const collapsed = state === "collapsed" && !isMobile;
  const { pathname, search } = useLocation();
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // The shell remounts on every route change, so keep the menu where it was.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const saved = Number(sessionStorage.getItem(SIDEBAR_SCROLL_KEY) || "0");
    if (saved > 0) el.scrollTop = saved;
    const onScroll = () => sessionStorage.setItem(SIDEBAR_SCROLL_KEY, String(el.scrollTop));
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  // Section containing the current page is always open; "Overview" and the
  // first group start open; everything else starts closed. Choices are
  // remembered per browser session so navigating doesn't re-collapse them.
  const here = currentItem(groups, pathname, search);
  const activeLabel = groups.find((g) => here && g.items.includes(here))?.label;
  const [open, setOpen] = useState<Record<string, boolean>>(() => {
    const saved = readOpenGroups();
    const next: Record<string, boolean> = {};
    groups.forEach((g, i) => {
      next[g.label] = saved[g.label] ?? i === 0;
    });
    return next;
  });

  const toggleGroup = (label: string, next: boolean) => {
    setOpen((prev) => {
      const merged = { ...prev, [label]: next };
      sessionStorage.setItem(SIDEBAR_GROUPS_KEY, JSON.stringify(merged));
      return merged;
    });
  };

  return (
    <Sidebar collapsible="icon" className="!border-0 p-0 md:py-3 md:pl-3 [&>div]:!bg-transparent">
      <div className="glass flex h-full min-h-0 flex-col overflow-hidden rounded-xl">
      <SidebarHeader className={cn("h-16 shrink-0 justify-center px-3.5 py-0", collapsed && "items-center px-0")}>
        <Link to={homeTo} aria-label="Site 99, home" className="focus-ring inline-flex items-center rounded-lg">
          {collapsed ? (
            <span aria-hidden className="mark-99 h-11 w-11 rounded-lg" />
          ) : (
            <>
              <img src={logo} alt="Site 99" className="hidden h-8 w-auto [.deck-light_&]:block" />
              <img src={logoDark} alt="Site 99" className="h-8 w-auto [.deck-light_&]:hidden" />
            </>
          )}
        </Link>
      </SidebarHeader>
      <SidebarContent ref={scrollRef} className={cn("bg-transparent px-2.5 pb-4", collapsed ? "gap-1 !overflow-y-auto pt-1" : "gap-0.5")}>
        {groups.map((group) => {
          const isOpen = collapsed || open[group.label] || group.label === activeLabel;
          const GroupIcon = GROUP_ICONS[group.label] ?? LayoutDashboard;
          const waiting = group.items.reduce((n, i) => n + (i.badge ?? 0), 0);
          // Closed menu: one picture per group. Pressing it opens the menu on that group.
          if (collapsed) {
            const on = group.label === activeLabel;
            return (
              <button key={group.label} type="button" title={group.label} aria-label={`${group.label}, open the menu`} onClick={() => { if (!open[group.label]) toggleGroup(group.label, true); setWide(true); }} className={cn("focus-ring relative mx-auto grid h-11 w-11 shrink-0 place-items-center rounded-lg", on ? "btn-red !bg-signal !text-white" : "text-ink hover:bg-paper-sunken")}>
                <GroupIcon className="h-5 w-5" aria-hidden />
                {waiting > 0 && <span className={cn("round absolute right-1.5 top-1.5 h-2 w-2 rounded-full", on ? "bg-white" : "bg-signal")} aria-hidden />}
              </button>
            );
          }
          return (
            <Collapsible key={group.label} open={isOpen} onOpenChange={(next) => toggleGroup(group.label, next)}>
              {!collapsed && (
                <CollapsibleTrigger className={cn("focus-ring flex min-h-11 w-full items-center gap-2.5 rounded-[7px] px-2.5 text-left text-sm font-bold hover:bg-paper-sunken", group.label === activeLabel ? "text-signal" : "text-ink")}>
                  <GroupIcon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{group.label}</span>
                  {!isOpen && waiting > 0 && <span className="tiny grid h-5 min-w-5 place-items-center rounded-full bg-signal px-1.5 text-[11px] font-bold text-paper">{countText(waiting)}</span>}
                  <span className="num text-[13px] font-semibold text-ink-soft">{group.items.length}</span>
                </CollapsibleTrigger>
              )}
              <CollapsibleContent forceMount={collapsed ? true : undefined}>
                <SidebarMenu className={cn("gap-0", !collapsed && "pb-2 pl-4", collapsed && "items-center")}>
                  {group.items.map((item) => {
                    const active = here === item;
                    const Icon = item.icon ?? LayoutDashboard;
                    return (
                      <SidebarMenuItem key={`${item.to}-${item.label}`}>
                        {item.head && !collapsed && <p className="px-3 pb-0.5 pt-2.5 text-xs font-semibold text-ink-soft">{item.head}</p>}
                        <SidebarMenuButton asChild isActive={active} tooltip={item.label}>
                          <Link
                            to={item.to}
                            aria-current={active ? "page" : undefined}
                            className={cn(
                              "relative flex h-auto min-h-[38px] items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm font-semibold focus-ring",
                              compact && "min-h-[32px] py-1 text-[13px]",
                              active ? "btn-red !bg-signal !text-white hover:!text-white" : "text-ink hover:bg-paper-sunken",
                            )}
                          >
                            <Icon className={cn("shrink-0", collapsed ? "!h-[18px] !w-[18px]" : "!h-4 !w-4", !active && "text-ink-soft")} strokeWidth={2.1} aria-hidden />
                            {!collapsed && <span className="min-w-0 flex-1 truncate">{item.label}</span>}
                            {!!item.badge && (
                              <span className={cn("num text-[13px] font-bold", active ? "text-white" : "text-signal", collapsed && "absolute right-0 top-0 text-[10px]")}>{countText(item.badge)}</span>
                            )}
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </CollapsibleContent>
            </Collapsible>
          );
        })}
      </SidebarContent>
      </div>
    </Sidebar>
  );
}

/** Type a few letters, press Enter, and the page opens. */
function PageFinder({ groups }: { groups: ShellNavGroup[] }) {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const [focus, setFocus] = useState(false);
  const hits = findPages(groups, q);
  const go = (to: string) => {
    setQ("");
    setFocus(false);
    (document.activeElement as HTMLElement | null)?.blur();
    navigate(to);
  };
  return (
    <div className="relative hidden lg:block">
      <input
        type="search"
        role="combobox"
        aria-label="Find a page"
        aria-expanded={focus && hits.length > 0}
        aria-controls="page-finder"
        placeholder="Find a page"
        value={q}
        onChange={(e) => { setQ(e.target.value); setAt(0); }}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setAt((n) => (hits.length ? (n + (e.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length : 0)); }
          else if (e.key === "Enter" && hits[at]) go(hits[at].to);
          else if (e.key === "Escape") setQ("");
        }}
        className="h-11 w-[200px] rounded-lg border border-rule bg-paper-raised/70 px-4 text-sm font-medium text-ink outline-none placeholder:text-ink-soft focus:border-signal xl:w-[230px]"
      />
      {focus && !!q.trim() && (
        <ul id="page-finder" role="listbox" aria-label="Pages" className="surface absolute right-0 top-[calc(100%+6px)] z-50 w-72 p-1.5">
          {hits.map((h, n) => (
            <li key={h.to + h.label} role="option" aria-selected={n === at}>
              <button type="button" onMouseDown={(e) => { e.preventDefault(); go(h.to); }} onMouseEnter={() => setAt(n)} className={cn("flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 text-left text-sm font-semibold text-ink", n === at && "bg-paper-sunken")}>
                {h.label}<span className="text-xs font-medium text-ink-soft">{h.group}</span>
              </button>
            </li>
          ))}
          {!hits.length && <li className="px-3 py-3 text-sm text-ink-soft">No page with that name.</li>}
        </ul>
      )}
    </div>
  );
}

const ShellCtx = createContext<((eyebrow: string) => void) | null>(null);

/** Stays mounted across every /app page so the menu never rebuilds or jumps. */
export function AppLayout() {
  const { loading } = useMyRoles();
  const [eyebrow, setEyebrow] = useState("Operating system");
  if (loading) return <AccessLoading />;
  return (
    <ShellCtx.Provider value={setEyebrow}>
      <ShellFrame eyebrow={eyebrow}>
        <Outlet />
      </ShellFrame>
    </ShellCtx.Provider>
  );
}

export function AppShell({
  children,
  eyebrow = "Operating system",
  nav,
}: {
  children: ReactNode;
  eyebrow?: string;
  nav?: ShellNavItem[];
}) {
  const setEyebrow = useContext(ShellCtx), inClientApp = !!useContext(ClientAppCtx);
  useEffect(() => {
    setEyebrow?.(eyebrow);
  }, [setEyebrow, eyebrow]);
  if (setEyebrow) return <>{children}</>;
  if (inClientApp) return <ClientChatFrame>{children}</ClientChatFrame>;
  return <ShellFrame eyebrow={eyebrow} nav={nav}>{children}</ShellFrame>;
}

function ShellFrame({
  children,
  eyebrow,
  nav,
}: {
  children: ReactNode;
  eyebrow: string;
  nav?: ShellNavItem[];
}) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const { displayName, email, title, userId, isStaff, isClient, talentId, roles, positions, viewRole, canSeeAs, seeAs, setSeeAs } = useMyRoles();
  const photo = useMyPhoto(userId);
  const [ownTitle, setOwnTitle] = useState<string | null>(null);
  const groups = useNavGroups(nav);
  useActivityTracker(isStaff ? "staff" : "client");

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate("/login", { replace: true });
  };

  const name = displayName || email || "Site 99";
  const homeTo = isStaff ? "/app" : isClient ? "/portal" : talentId ? "/talent-portal" : "/";
  const hasMenu = groups.length > 0;

  // Appearance: light unless this person chose otherwise; the choice is remembered on the account.
  const [theme, setThemeState] = useState<ThemeMode>(readTheme());

  useEffect(() => onThemeChange(setThemeState), []);

  useEffect(() => {
    if (theme !== "system" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const onChange = () => setThemeState("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme]);

  // Pull the saved choice once we know who is signed in.
  const [navDensity, setNavDensity] = useState<"comfortable" | "compact">("comfortable");
  useEffect(() => {
    if (!userId) return;
    let cancel = false;
    (async () => {
      const { data } = await supabase.from("team_members").select("theme, theme_set_at, nav_density").eq("user_id", userId).maybeSingle();
      const row = data as { theme?: string | null; theme_set_at?: string | null; nav_density?: string } | null;
      if (cancel) return;
      if (row) setTheme(savedTheme(row));
      if (row?.nav_density === "compact" || row?.nav_density === "comfortable") setNavDensity(row.nav_density);
    })();
    return () => {
      cancel = true;
    };
  }, [userId]);

  const chooseTheme = (mode: ThemeMode) => {
    setTheme(mode);
    if (userId && isStaff) {
      supabase.from("team_members").update({ theme: mode, theme_set_at: new Date().toISOString() }).eq("user_id", userId).then(() => undefined);
    }
  };

  // Drawers, dialogs and menus render into <body>, outside the shell,
  // so the deck tokens have to live on <body> while the app is open.
  useEffect(() => {
    applyThemeClasses(document.body, theme);
    return () => document.body.classList.remove("deck", "deck-light");
  }, [theme]);

  const light = resolveTheme(theme) === "light";

  /* ---- what the header and phone bar show, all read from the same menu groups ---- */
  const items = groups.flatMap((g) => g.items);
  const byPath = (to: string) => items.find((i) => i.to.split("?")[0] === to.split("?")[0]);
  const here = currentItem(groups, pathname, search);
  const section = groups.find((g) => here && g.items.includes(here))?.label;
  const pageTitle = (here?.label ?? eyebrow).split(" · ")[0];
  const subLine = title || (isClient && !isStaff ? "Client portal" : talentId && !isStaff ? "Talent portal" : eyebrow);
  const chat = items.find((i) => i.label === "Chat");

  const tabChoices: PhoneTab[] = nav
    ? []
    : isStaff
    ? pickPhoneTabs(viewRole ? [viewRole] : positions.length ? positions : roles, groups)
    : isClient
    ? [{ to: "/portal/calendar", label: "Calendar" }, { to: "/portal/results", label: "Results" }]
    : talentId
    ? [{ to: "/talent-portal/bookings", label: "Bookings" }, { to: "/talent-portal/earnings", label: "Earnings" }]
    : [];
  const tabs: PhoneTabItem[] = tabChoices
    .filter((t) => menuAllows(groups, t.to))
    .map((t) => ({ ...t, icon: TAB_ICON[t.label] ?? byPath(t.to)?.icon ?? ListChecks, badge: byPath(t.to)?.badge }));
  const jobRoles = seeAs ? [seeAs] : viewRole ? [viewRole] : positions.length ? positions : roles;
  const creates = nav ? [] : createChoices(groups, isStaff ? "staff" : isClient ? "client" : talentId ? "talent" : "other", jobRoles);
  const onHome = pathname === homeTo;
  const first = name.includes("@") ? name.split("@")[0] : isClient && !isStaff ? name : name.split(/\s+/)[0];
  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Kampala" }).replace(",", "");

  const [menuOpen, setMenuOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  useEffect(() => {
    setMenuOpen(false);
    setCreateOpen(false);
  }, [pathname, search]);
  // The phone's back button closes the menu instead of leaving the page.
  useEffect(() => {
    if (!menuOpen) return;
    history.pushState({ ...history.state, menu: true }, "");
    const back = () => setMenuOpen(false);
    addEventListener("popstate", back);
    return () => removeEventListener("popstate", back);
  }, [menuOpen]);
  // A page from the menu shows its menu name. A page inside it shows its own name and an arrow back.
  const top = !!here && here.to.split("?")[0] === pathname;
  const inner = hasMenu && !menuOpen && !onHome && !!here && !top;
  const menuName = top ? (pageTitle === "Overview" ? section : pageTitle === "Overview & people" ? "People and access" : pageTitle.replace(/ & /g, " and ")) : null;
  const head = menuOpen ? "Menu" : onHome ? `Hello, ${first}` : pathname === "/app/finance" ? "Money" : menuName ?? ownTitle ?? pageTitle;
  const underHead = menuOpen ? subLine : onHome ? today : pathname === "/app/finance" ? new Date().toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "Africa/Kampala" }) : inner ? pageTitle : pathname.startsWith("/app/people/") ? "Team" : section && section !== head ? section : top ? "Overview" : subLine;

  const iconBtn = "focus-ring relative glass grid h-[46px] w-[46px] shrink-0 place-items-center rounded-full border-0 text-ink max-md:!rounded-full";

  return (
    <SidebarProvider>
      <div className={cn("deck isolate relative flex min-h-screen w-full bg-paper text-ink", light && "deck-light")}>
        <div className="deck-tints" aria-hidden />
        <UploadPill />
        {userId && (isStaff || isClient) && <ChatBanner userId={userId} base={isStaff ? "/app/chat" : "/portal/chat"} />}
        {hasMenu && <ShellSidebar groups={groups} compact={navDensity === "compact"} homeTo={homeTo} />}

        <div className="flex-1 flex flex-col min-w-0">
          <header className="shell-top sticky top-0 z-40 flex min-h-[calc(4.6rem+env(safe-area-inset-top))] items-center gap-3 px-4 pb-1.5 pt-[calc(0.6rem+env(safe-area-inset-top))] md:h-[72px] md:min-h-0 md:gap-3 md:px-8 md:py-0">
            {hasMenu ? (
              <>
                <SidebarTrigger className="hidden h-11 w-11 rounded-lg text-ink-soft focus-ring md:inline-flex" />
                {inner && here && <Link to={here.to} aria-label={`Back to ${pageTitle}`} className={cn(iconBtn, "round md:hidden")}><ChevronLeft className="h-[22px] w-[22px]" aria-hidden /></Link>}
                <button type="button" onClick={() => setMenuOpen(true)} aria-label="Your menu" className={cn("round focus-ring shrink-0 rounded-full md:hidden", inner && "hidden")}>
                  <Avatar name={name} photo={photo} className="h-[46px] w-[46px]" />
                </button>
                <Link to={isStaff ? "/app/settings" : homeTo} aria-label={isStaff ? "My settings" : name} className="round focus-ring hidden shrink-0 rounded-full md:inline-flex">
                  <Avatar name={name} photo={photo} className="h-[42px] w-[42px]" />
                </Link>
              </>
            ) : (
              <Link to="/" className="focus-ring shrink-0 rounded-md" aria-label="Site 99">
                <span aria-hidden className="mark-99 h-9 w-9 rounded-md" />
              </Link>
            )}
            <div className="min-w-0 flex-1 md:hidden">
              <h1 className={cn("line-clamp-2 font-extrabold tracking-[-0.02em] text-ink", head.length > 15 ? "text-[17px] leading-tight" : "text-[22px] leading-[1.15]")}>{head}</h1>
              <p className="truncate text-sm leading-snug text-ink-soft">{underHead}</p>
            </div>
            <div className="hidden min-w-0 flex-1 md:block">
              <div className="truncate text-[15px] font-bold leading-snug text-ink">{name}</div>
              <div className="truncate text-[13px] leading-snug text-ink-soft">{[section, pageTitle].filter(Boolean).join(" / ")}</div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="hidden lg:inline-flex"><HelpButton /></span>
              {chat && (
                <Link to={chat.to} aria-label={chat.badge ? `Chat, ${chat.badge} unread` : "Chat"} className={cn(iconBtn, "md:hidden", inner && "hidden")}>
                  <MessageCircle className="h-[18px] w-[18px]" aria-hidden />
                  {!!chat.badge && <span className="tiny absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-signal px-1 text-[10px] font-bold leading-none text-paper">{countText(chat.badge)}</span>}
                </Link>
              )}
              {userId && <NotificationBell />}
              {hasMenu && <PageFinder groups={groups} />}
              <span className="hidden md:inline-flex">
                <button onClick={signOut} className="grid h-11 w-11 place-items-center rounded-lg text-ink-soft hover:bg-paper-sunken hover:text-ink focus-ring" aria-label="Sign out" title="Sign out">
                  <LogOut className="h-[18px] w-[18px]" />
                </button>
              </span>
            </div>
          </header>

          {seeAs && (
            <div role="status" className="mx-4 mb-2 mt-1 flex items-center gap-3 rounded-lg bg-signal px-4 py-2.5 text-sm font-semibold text-white md:mx-8">
              <span className="min-w-0 flex-1">You are seeing the app as {ROLE_LABELS[seeAs]}. The records are still yours.</span>
              <button type="button" onClick={() => { setSeeAs(null); navigate("/app"); }} className="focus-ring min-h-11 shrink-0 rounded-md bg-white px-4 font-bold text-[#17171b]">Back to me</button>
            </div>
          )}
          <main className="mobile-page flex-1 min-w-0 overflow-x-clip px-4 pb-[calc(7.5rem+env(safe-area-inset-bottom))] pt-1 md:px-8 md:pb-10 md:pt-3">
            {hasMenu && menuOpen && (
              <PhoneMenu
                groups={groups} groupIcon={(l) => GROUP_ICONS[l] ?? LayoutDashboard} name={name} sub={subLine} photo={photo} userId={userId} isStaff={isStaff} actions={creates}
                note={isStaff ? (roles.includes("founder") ? "Full control of every page" : `You can open ${items.length} pages`) : "You see only what is yours"}
                settingsTo={isStaff ? "/app/settings" : null} accessTo={menuAllows(groups, "/app/system-admin") ? "/app/system-admin" : null}
                seeAs={canSeeAs && !nav ? { value: seeAs, options: SEE_AS.map((x) => ({ value: x, label: ROLE_LABELS[x] })), set: (v) => { setSeeAs(v as StaffRole | null); navigate("/app"); } } : null}
                theme={theme} onTheme={chooseTheme} onSignOut={signOut} onClose={() => setMenuOpen(false)}
              />
            )}
            <div data-top={top || undefined} className={menuOpen ? "max-md:hidden" : undefined}><ShellTitle.Provider value={setOwnTitle}>{children}</ShellTitle.Provider></div>
          </main>

          {hasMenu && (
            <>
              <PhoneTabBar
                home={{ to: homeTo, label: "Home", icon: HomeIcon, end: true }}
                tabs={tabs}
                showCreate={creates.length > 0}
                onCreate={() => setCreateOpen(true)}
                onMenu={() => setMenuOpen((v) => !v)}
                onGo={() => { if (menuOpen) { setMenuOpen(false); window.scrollTo({ top: 0 }); } }}
                menuOpen={menuOpen}
              />
              <CreateSheet open={createOpen} onOpenChange={setCreateOpen} choices={creates} />
            </>
          )}
        </div>
      </div>
    </SidebarProvider>
  );
}

export default AppShell;
