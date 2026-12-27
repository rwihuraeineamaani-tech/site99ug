/** What a contract needs next, worked out the same way for the tiles, the chips and the list. */
export type PhoneContract = {
  id: string;
  source: "legal" | "resident";
  party_name: string;
  title: string;
  starts_on: string | null;
  ends_on: string | null;
  value_ugx: number | null;
  approval_state?: string;
  status: string;
  file_path: string | null;
};

const LIVE = ["active", "renewal_due", "signed"];
export const daysTo = (date: string | null, today: string) => (date ? Math.round((Date.parse(date) - Date.parse(today)) / 864e5) : null);

export function contractState(c: PhoneContract, today: string, owed = 0, renewed = false) {
  const left = daysTo(c.ends_on, today);
  const over = left !== null && left < 0;
  const live = LIVE.includes(c.status) && !over;
  const founder = c.source === "resident" && c.approval_state === "submitted";
  const ending = live && left !== null && left <= 30 && !renewed;
  const tag: { text: string; tone: "late" | "warn" | "ok" | "quiet" } =
    c.status === "cancelled" ? { text: "Cancelled", tone: "quiet" }
    : founder ? { text: "With a founder", tone: "warn" }
    : c.approval_state === "returned" ? { text: "Sent back", tone: "late" }
    : owed > 0 && (over || c.status === "ended_unpaid") ? { text: "Ended, balance owed", tone: "late" }
    : over || ["complete", "archived", "renewed", "ended_unpaid"].includes(c.status) ? { text: "Finished", tone: "quiet" }
    : ending ? { text: left === 0 ? "Ends today" : `Ends in ${left} ${left === 1 ? "day" : "days"}`, tone: "warn" }
    : live ? { text: "Active", tone: "ok" }
    : { text: "Draft", tone: "quiet" };
  return { live, founder, ending, left, tag, noCopy: live && !c.file_path, ended: over || ["complete", "archived", "ended_unpaid", "cancelled", "renewed"].includes(c.status) };
}
