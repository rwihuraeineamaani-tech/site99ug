import Seo from "@/components/Seo";
import AppShell from "@/components/system/AppShell";
import { useMyRoles } from "@/hooks/useMyRoles";
import { AccessRequests } from "@/pages/Admin";

/** Where the people alerted about a new website request read it. */
export default function WebsiteRequests() {
  const { has } = useMyRoles();
  const allowed = has("admin", "site_editor", "founder", "sales_head", "operations_manager");
  return (
    <AppShell eyebrow="Website requests">
      <Seo title="Website requests · Site 99" description="Requests sent from the Site 99 website." path="/app/website-requests" noindex />
      {allowed ? <AccessRequests /> : (
        <div className="rounded-xl border border-rule py-14 text-center">
          <h1 className="font-semibold">Website requests are read by the founders, sales and operations.</h1>
          <p className="mt-1 text-sm text-ink-soft">Ask one of them if you need to see a request.</p>
        </div>
      )}
    </AppShell>
  );
}
