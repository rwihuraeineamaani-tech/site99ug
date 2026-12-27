/** Dates for personal to-dos. Everything is counted in Kampala time (UTC+3, no daylight saving). */
import { addDays, dayDiff, dowOf } from "@/lib/recurrence";

export type Repeat = "none" | "day" | "weekdays" | "week" | "month";
export const KAMPALA = "Africa/Kampala";
const KAMPALA_OFFSET = "+03:00";
export const DEFAULT_RING_TIME = "09:00";

const dayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: KAMPALA, year: "numeric", month: "2-digit", day: "2-digit" });
const timeFmt = new Intl.DateTimeFormat("en-GB", { timeZone: KAMPALA, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** Today's date in Kampala as YYYY-MM-DD, whatever the device clock is set to. */
export function kampalaToday(now: Date = new Date()): string {
  return dayFmt.format(now);
}

/** The Kampala day of a date ("2027-01-04") or a timestamp. */
export function kampalaDayOf(value: string | null | undefined): string | null {
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value.slice(0, 10) : dayFmt.format(d);
}

/** Kampala clock time as HH:MM. */
export function kampalaTime(at: Date): string {
  return timeFmt.format(at);
}

function lastDayOfMonth(year: number, month1: number): number {
  return new Date(Date.UTC(year, month1, 0)).getUTCDate();
}

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The next day in a repeat series, after both the current due day and `after`.
 * Mirrors public.personal_todo_next_date in the database.
 */
export function nextRepeatDate(repeat: Repeat, due: string | null, dom: number | null, after: string): string | null {
  if (!due || repeat === "none") return null;
  const a = after > due ? after : due;
  switch (repeat) {
    case "day":
      return addDays(a, 1);
    case "weekdays": {
      let d = addDays(a, 1);
      while (dowOf(d) === 0 || dowOf(d) === 6) d = addDays(d, 1);
      return d;
    }
    case "week":
      return addDays(due, 7 * (Math.floor(dayDiff(a, due) / 7) + 1));
    case "month": {
      const want = Math.max(1, dom ?? Number(due.slice(8, 10)));
      let y = Number(a.slice(0, 4));
      let m = Number(a.slice(5, 7));
      for (let i = 0; i < 24; i++) {
        const d = `${y}-${pad(m)}-${pad(Math.min(want, lastDayOfMonth(y, m)))}`;
        if (d > a) return d;
        m += 1;
        if (m > 12) { m = 1; y += 1; }
      }
      return null;
    }
    default:
      return null;
  }
}

/** The moment a to-do falls due. With no time it counts from 09:00. */
export function dueInstant(dueDate: string, dueTime: string | null | undefined): Date {
  return new Date(`${dueDate}T${(dueTime || DEFAULT_RING_TIME).slice(0, 5)}:00${KAMPALA_OFFSET}`);
}

type Ringable = {
  due_date: string | null;
  due_time: string | null;
  remind_minutes: number | null;
  snoozed_until?: string | null;
  repeat?: Repeat | null;
  repeat_dom?: number | null;
};

/** A reminder that rang this long ago still counts as due now. Same window as the database job. */
export const RING_WINDOW_MS = 12 * 3_600_000;

/** Is `day` one of the days in a repeat series? Mirrors public.personal_todo_occurs_on in the database. */
export function occursOn(repeat: Repeat, due: string | null, dom: number | null, day: string): boolean {
  if (!due || day < due) return false;
  if (day === due) return true;
  switch (repeat) {
    case "day":
      return true;
    case "weekdays":
      return dowOf(day) !== 0 && dowOf(day) !== 6;
    case "week":
      return dayDiff(day, due) % 7 === 0;
    case "month": {
      const want = Math.max(1, dom ?? Number(due.slice(8, 10)));
      return Number(day.slice(8, 10)) === Math.min(want, lastDayOfMonth(Number(day.slice(0, 4)), Number(day.slice(5, 7))));
    }
    default:
      return false;
  }
}

/**
 * When the reminder rings. Null means it never rings.
 * One-off: the snooze time if set, else due time minus the lead time.
 * Repeating: every occurrence rings, ticked or not. This gives the latest ring from the
 * last 12 hours if there is one, else the next ring to come. Nothing rings before a snooze.
 */
export function ringAt(t: Ringable, now: Date = new Date()): Date | null {
  const snooze = t.snoozed_until ? new Date(t.snoozed_until) : null;
  const repeat = t.repeat ?? "none";
  if (repeat === "none" || !t.due_date || t.remind_minutes == null) {
    if (snooze) return snooze;
    if (!t.due_date || t.remind_minutes == null) return null;
    return new Date(dueInstant(t.due_date, t.due_time).getTime() - t.remind_minutes * 60_000);
  }
  const nowMs = now.getTime();
  const from = addDays(kampalaToday(now), -2);
  const start = t.due_date > from ? t.due_date : from;
  let latest: Date | null = snooze && snooze.getTime() <= nowMs ? snooze : null;
  let upcoming: Date | null = snooze && snooze.getTime() > nowMs ? snooze : null;
  for (let i = 0; i <= 45; i++) {
    const day = addDays(start, i);
    if (!occursOn(repeat, t.due_date, t.repeat_dom ?? null, day)) continue;
    const ring = new Date(dueInstant(day, t.due_time).getTime() - t.remind_minutes * 60_000);
    if (snooze && ring.getTime() <= snooze.getTime()) continue;
    if (ring.getTime() <= nowMs) {
      if (!latest || ring.getTime() > latest.getTime()) latest = ring;
    } else {
      if (!upcoming || ring.getTime() < upcoming.getTime()) upcoming = ring;
      break;
    }
  }
  if (latest && latest.getTime() > nowMs - RING_WINDOW_MS) return latest;
  return upcoming ?? latest;
}

const dayNameFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });

/** "today", "tomorrow", "yesterday" or "Fri 1 Jan". */
export function dayWords(day: string, today: string = kampalaToday()): string {
  const diff = dayDiff(day, today);
  if (diff === 0) return "today";
  if (diff === 1) return "tomorrow";
  if (diff === -1) return "yesterday";
  const [y, m, d] = day.split("-").map(Number);
  return dayNameFmt.format(new Date(Date.UTC(y, m - 1, d))).replace(",", "");
}

/** "Rings tomorrow at 09:00", in plain words. */
export function ringWords(ring: Date | null, now: Date = new Date()): string {
  if (!ring) return "No reminder";
  const day = dayWords(kampalaToday(ring), kampalaToday(now));
  const on = ["today", "tomorrow", "yesterday"].includes(day) ? day : `on ${day}`;
  return `${ring.getTime() <= now.getTime() ? "Rang" : "Rings"} ${on} at ${kampalaTime(ring)}`;
}

export type SnoozeChoice = "10m" | "1h" | "tomorrow";

/** Snooze targets: 10 minutes, 1 hour, or tomorrow at 08:00 Kampala time. */
export function snoozeUntil(choice: SnoozeChoice, now: Date = new Date()): Date {
  if (choice === "10m") return new Date(now.getTime() + 10 * 60_000);
  if (choice === "1h") return new Date(now.getTime() + 60 * 60_000);
  return dueInstant(addDays(kampalaToday(now), 1), "08:00");
}

export const REPEAT_LABEL: Record<Repeat, string> = {
  none: "Never",
  day: "Every day",
  weekdays: "Weekdays",
  week: "Every week",
  month: "Every month",
};

export const REMIND_OPTIONS: { value: string; label: string; minutes: number | null }[] = [
  { value: "0", label: "On time", minutes: 0 },
  { value: "10", label: "10 min before", minutes: 10 },
  { value: "60", label: "1 hour before", minutes: 60 },
  { value: "1440", label: "1 day before", minutes: 1440 },
  { value: "off", label: "No reminder", minutes: null },
];
