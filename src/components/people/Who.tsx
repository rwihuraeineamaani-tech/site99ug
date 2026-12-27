import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Avatar } from "@/components/system/MyAvatar";
import { usePeople } from "@/hooks/usePeople";
import { profilePath } from "@/lib/people";
import { cn } from "@/lib/utils";

/** Someone's photo. Press it for their profile. `still` is for places where the whole row already opens something. */
export function WhoPhoto({ id, name, className, still }: { id?: string | null; name?: string; className?: string; still?: boolean }) {
  const p = usePeople().team.get(id ?? ""), n = name ?? p?.name ?? "Someone", pic = <Avatar name={n} photo={p?.photo} className={className} />;
  return p && !still ? <Link to={profilePath(p.id)} aria-label={`${n}, profile`} className="round focus-ring shrink-0 rounded-full">{pic}</Link> : pic;
}

/** Someone's name, with a small photo in front unless `bare`. Press it for their profile. */
export function Who({ id, name, className, still, bare, children }: { id?: string | null; name?: string; className?: string; still?: boolean; bare?: boolean; children?: ReactNode }) {
  const p = usePeople().team.get(id ?? ""), n = name ?? p?.name ?? "Someone";
  const inner = <>{!bare && p && <Avatar name={n} photo={p.photo} className="mr-1.5 !inline-grid h-6 w-6 align-middle text-[10px]" />}{children ?? n}</>;
  return p && !still ? <Link to={profilePath(p.id)} className={cn("focus-ring rounded hover:text-signal", className)}>{inner}</Link> : <span className={className}>{inner}</span>;
}

/** Several names in a line. */
export function WhoList({ ids, name, none, still }: { ids: string[]; name?: (id: string) => string; none: string; still?: boolean }) {
  return ids.length ? <span className="inline-flex max-w-full flex-wrap gap-x-3 gap-y-1">{ids.map((id) => <Who key={id} id={id} name={name?.(id)} still={still} />)}</span> : <>{none}</>;
}
