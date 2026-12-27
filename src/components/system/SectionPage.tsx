import { ReactNode } from "react";
import Seo from "@/components/Seo";
import AppShell from "@/components/system/AppShell";
import { PageHeader } from "@/components/system";

/** Shared page frame for the multi-tab departments (Legal, Management). */
export default function SectionPage({
  eyebrow,
  title,
  lede,
  path,
  actions,
  phoneBare,
  children,
}: {
  eyebrow: string;
  title: string;
  lede: string;
  path: string;
  actions?: ReactNode;
  /** The page draws its own phone screen, so the big heading is for desktop only. */
  phoneBare?: boolean;
  children: ReactNode;
}) {
  return (
    <AppShell eyebrow={eyebrow}>
      <Seo title={`${title.replace(/\.$/, "")}, ${eyebrow} · Site 99`} description={lede} path={path} noindex />
      <PageHeader eyebrow={eyebrow} title={title} lede={lede} actions={actions} className={phoneBare ? "max-md:hidden" : undefined} />
      {children}
    </AppShell>
  );
}
