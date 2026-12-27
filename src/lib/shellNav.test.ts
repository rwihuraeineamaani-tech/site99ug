import { describe, expect, it } from "vitest";
import { designMenu, findPages, createChoices, currentItem, pickPhoneTabs, type ShellNavGroup } from "@/lib/shellNav";

const menu = (...paths: string[]): ShellNavGroup[] => [{ label: "Menu", items: paths.map((to) => ({ to, label: to })) }];
const base = ["/app", "/app/todo", "/app/chat", "/app/calendar", "/app/finance/requests"];

describe("phone tabs by position", () => {
  it("founders get Content and Finance", () => {
    const tabs = pickPhoneTabs(["founder"], menu(...base, "/app/content", "/app/finance"));
    expect(tabs.map((t) => t.label)).toEqual(["Content", "Finance"]);
  });
  it("operations get Content and Finance requests", () => {
    const tabs = pickPhoneTabs(["operations_manager"], menu(...base, "/app/content"));
    expect(tabs.map((t) => t.to)).toEqual(["/app/content", "/app/finance/requests"]);
  });
  it("finance get Cashbook and Payments", () => {
    const tabs = pickPhoneTabs(["finance_ops"], menu(...base, "/app/finance/cashbook", "/app/finance/payments"));
    expect(tabs.map((t) => t.label)).toEqual(["Cashbook", "Payments"]);
  });
  it("sales get Deals and Contracts, or To-Do when Contracts is not theirs", () => {
    expect(pickPhoneTabs(["sales_head"], menu(...base, "/app/sales", "/app/legal/contracts")).map((t) => t.label)).toEqual(["Deals", "Contracts"]);
    expect(pickPhoneTabs(["sales_head"], menu(...base, "/app/sales")).map((t) => t.label)).toEqual(["Deals", "To-Do"]);
  });
  it("an administrator with a job keeps the bar for that job", () => {
    const all = menu(...base, "/app/sales", "/app/legal/contracts", "/app/content", "/app/finance");
    expect(pickPhoneTabs(["admin", "sales_head", "legal"], all).map((t) => t.label)).toEqual(["Deals", "Contracts"]);
    expect(pickPhoneTabs(["admin", "operations_manager"], all).map((t) => t.label)).toEqual(["Content", "Requests"]);
    expect(pickPhoneTabs(["admin"], all).map((t) => t.label)).toEqual(["Content", "Finance"]);
  });
  it("falls back to To-Do and Chat when the menu does not show the page", () => {
    expect(pickPhoneTabs(["founder"], menu(...base)).map((t) => t.label)).toEqual(["To-Do", "Chat"]);
    expect(pickPhoneTabs(["team_member"], menu(...base)).map((t) => t.label)).toEqual(["To-Do", "Chat"]);
  });
  it("never repeats a tab", () => {
    const tabs = pickPhoneTabs(["creative"], menu(...base));
    expect(tabs.map((t) => t.label)).toEqual(["To-Do", "Chat"]);
  });
});

describe("the + button", () => {
  it("always offers a to-do to staff, and only pages their menu shows", () => {
    const labels = createChoices(menu(...base), "staff").map((c) => c.label);
    expect(labels).toEqual(["Add a to-do", "Ask for money", "Add to the calendar"]);
  });
  it("offers nothing to people with nothing to create", () => {
    expect(createChoices(menu("/talent-portal"), "other")).toEqual([]);
  });
});

describe("page title", () => {
  it("picks the most exact menu item", () => {
    const groups: ShellNavGroup[] = [{ label: "Menu", items: [{ to: "/app/kpi", label: "My KPI" }, { to: "/app/kpi/desk", label: "KPI desk" }] }];
    expect(currentItem(groups, "/app/kpi/desk", "")?.label).toBe("KPI desk");
  });
});

describe("the designed menu", () => {
  const g = [{ label: "A", items: ["/app", "/app/todo", "/app/finance", "/app/finance/cashbook", "/app/sales?tab=leads", "/app/sops", "/app/sops?dept=finance", "/app/brand-new"].map((to) => ({ to, label: to })) }];
  it("keeps every page once, in its section", () => {
    const m = designMenu(g, ["finance_ops"]);
    expect(m.map((x) => x.label)).toEqual(["My day", "Finance", "Team space", "Sales", "More"]);
    expect(m.flatMap((x) => x.items.map((i) => i.to)).sort()).toEqual(g[0].items.map((i) => i.to).filter((x) => !x.includes("?dept")).sort());
  });
  it("finds pages by name or section", () => {
    expect(findPages(designMenu(g, []), "finance cash").map((x) => x.to)).toEqual(["/app/finance/cashbook"]);
    expect(findPages(designMenu(g, []), " ")).toEqual([]);
  });
});
