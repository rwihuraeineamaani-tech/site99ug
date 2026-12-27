/** Sent when someone changes their photo, so every screen shows the new one. */
export const AVATAR_CHANGED = "site99:avatar";
export const profilePath = (id: string) => `/app/people/${id}`;
/** Where a photo or name in a chat leads: a teammate's profile, or a client's record. Null when there is nothing this person may open. */
export function pageOf(p: { user_id: string; display_name: string; person_kind: string }, dir: { team: Map<string, unknown>; clients: Map<string, { id: string }> }, isStaff: boolean): string | null {
  if (!isStaff) return null;
  if (p.person_kind !== "client") return dir.team.has(p.user_id) ? profilePath(p.user_id) : null;
  const c = dir.clients.get(p.display_name);
  return c ? `/app/residents/${c.id}` : null;
}
