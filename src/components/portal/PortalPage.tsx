import { ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { MessageCircle } from "lucide-react";
import Seo from "@/components/Seo";
import AppShell from "@/components/system/AppShell";
import { PageHeader, StatusChip } from "@/components/system";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PortalClient } from "@/hooks/usePortalClient";
import PushPromptBanner from "@/components/dashboard/PushPromptBanner";
import { useMyRoles } from "@/hooks/useMyRoles";

const TABS = [
  { to: "/portal", label: "Overview", end: true },
  { to: "/portal/work", label: "Your work" },
  { to: "/portal/calendar", label: "Calendar" },
  { to: "/portal/strategy", label: "Strategy" },
  { to: "/portal/shoots", label: "Shoot days" },
  { to: "/portal/money", label: "Money" },
  { to: "/portal/ideas", label: "Ideas" },
  { to: "/portal/reports", label: "Reports" },
  { to: "/portal/files", label: "Brand files" },
  { to: "/portal/documents", label: "Documents" },
];

export default function PortalPage({
  title,
  lede,
  client,
  loading,
  children,
}: {
  title: string;
  lede?: string;
  client: PortalClient | null;
  loading: boolean;
  children: ReactNode;
}) {
  const { userId } = useMyRoles();
  return (
    <AppShell eyebrow="Client portal">
      <Seo title={`${title} · Site 99`} description="Your Site 99 engagement." path="/portal" noindex />
      <PageHeader
        eyebrow={client?.name ?? "Client portal"}
        title={loading ? "Loading…" : title}
        lede={lede}
        actions={
          client ? (
            <div className="flex items-center max-md:hidden gap-2">
              <Link to="/portal/chat" className="max-md:hidden">
                <Button size="sm" className="gap-2">
                  <MessageCircle className="h-4 w-4" /> Chat
                </Button>
              </Link>
              <StatusChip value={client.status} />
            </div>
          ) : undefined
        }
      />

      {client && <PushPromptBanner userId={userId} audience="client" />}
      {client && (
        <nav className="no-scrollbar -mx-3 -mt-2 mb-5 hidden">
          {TABS.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.end}
              className={({ isActive }) =>
                cn("tab-btn focus-ring", isActive && "hero-ink")
              }
            >
              {t.label}
            </NavLink>
          ))}
        </nav>
      )}

      {!loading && !client ? (
        <div className="surface rounded-2xl p-10 text-center text-sm text-ink-soft">
          Your account isn’t linked to an engagement yet. Ask your Site 99 contact to finish the invite.
        </div>
      ) : (
        children
      )}
    </AppShell>
  );
}

export function PortalCard({
  title,
  hint,
  children,
  className,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("surface rounded-2xl p-5", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base font-bold text-ink">{title}</h2>
        {hint && <div className="text-xs text-ink-faint">{hint}</div>}
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function PortalEmpty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-hairline p-6 text-center text-sm text-ink-soft">{children}</div>;
}
