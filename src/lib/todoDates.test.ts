import { describe, expect, it } from "vitest";
import { dayWords, kampalaToday, nextRepeatDate, occursOn, ringAt, ringWords, snoozeUntil } from "@/lib/todoDates";

describe("Kampala today", () => {
  it("is already the next day in Kampala late in the UTC evening", () => {
    expect(kampalaToday(new Date("2027-01-04T21:30:00Z"))).toBe("2027-01-05");
  });
  it("stays on the same day before 21:00 UTC", () => {
    expect(kampalaToday(new Date("2027-01-04T20:59:00Z"))).toBe("2027-01-04");
  });
  it("crosses the year at 21:00 UTC on 31 December", () => {
    expect(kampalaToday(new Date("2026-12-31T21:00:00Z"))).toBe("2027-01-01");
  });
});

describe("next date for each repeat rule", () => {
  it("never repeats when the rule is none or there is no day", () => {
    expect(nextRepeatDate("none", "2027-01-04", null, "2027-01-04")).toBeNull();
    expect(nextRepeatDate("day", null, null, "2027-01-04")).toBeNull();
  });
  it("every day: the day after today", () => {
    expect(nextRepeatDate("day", "2027-01-04", null, "2027-01-04")).toBe("2027-01-05");
    expect(nextRepeatDate("day", "2027-01-01", null, "2027-01-04")).toBe("2027-01-05");
  });
  it("every day: ticked early, it still moves on from its own day", () => {
    expect(nextRepeatDate("day", "2027-01-06", null, "2027-01-04")).toBe("2027-01-07");
  });
  it("weekdays: Friday goes to Monday", () => {
    // 8 January 2027 is a Friday.
    expect(nextRepeatDate("weekdays", "2027-01-08", null, "2027-01-08")).toBe("2027-01-11");
  });
  it("weekdays: Saturday and Sunday go to Monday, Tuesday goes to Wednesday", () => {
    expect(nextRepeatDate("weekdays", "2027-01-08", null, "2027-01-09")).toBe("2027-01-11");
    expect(nextRepeatDate("weekdays", "2027-01-08", null, "2027-01-10")).toBe("2027-01-11");
    expect(nextRepeatDate("weekdays", "2027-01-12", null, "2027-01-12")).toBe("2027-01-13");
  });
  it("every week: keeps the weekday and skips missed weeks", () => {
    expect(nextRepeatDate("week", "2027-01-04", null, "2027-01-04")).toBe("2027-01-11");
    expect(nextRepeatDate("week", "2027-01-04", null, "2027-01-20")).toBe("2027-01-25");
    expect(nextRepeatDate("week", "2027-01-04", null, "2027-01-11")).toBe("2027-01-18");
  });
  it("every month on the 31st: 31 Jan, 28 Feb, 31 Mar, 30 Apr", () => {
    expect(nextRepeatDate("month", "2027-01-31", 31, "2027-01-31")).toBe("2027-02-28");
    expect(nextRepeatDate("month", "2027-02-28", 31, "2027-02-28")).toBe("2027-03-31");
    expect(nextRepeatDate("month", "2027-03-31", 31, "2027-03-31")).toBe("2027-04-30");
  });
  it("every month on the 31st in a leap year lands on 29 Feb", () => {
    expect(nextRepeatDate("month", "2028-01-31", 31, "2028-01-31")).toBe("2028-02-29");
  });
  it("every month: December rolls into January, and a late one jumps to the next day still to come", () => {
    expect(nextRepeatDate("month", "2026-12-15", 15, "2026-12-15")).toBe("2027-01-15");
    expect(nextRepeatDate("month", "2026-10-15", 15, "2027-01-04")).toBe("2027-01-15");
    expect(nextRepeatDate("month", "2026-10-15", 15, "2027-01-20")).toBe("2027-02-15");
  });
  it("every month with no saved day uses the day of the due date", () => {
    expect(nextRepeatDate("month", "2027-01-10", null, "2027-01-10")).toBe("2027-02-10");
  });
});

describe("ring time", () => {
  const base = { due_date: "2027-01-05", due_time: null as string | null, remind_minutes: 0 as number | null, snoozed_until: null as string | null };
  it("with no time, counts from 09:00 Kampala", () => {
    expect(ringAt(base)?.toISOString()).toBe("2027-01-05T06:00:00.000Z");
  });
  it("with a time, rings at that Kampala time", () => {
    expect(ringAt({ ...base, due_time: "14:30:00" })?.toISOString()).toBe("2027-01-05T11:30:00.000Z");
  });
  it("takes off the lead time, with and without a time", () => {
    expect(ringAt({ ...base, due_time: "14:30", remind_minutes: 10 })?.toISOString()).toBe("2027-01-05T11:20:00.000Z");
    expect(ringAt({ ...base, remind_minutes: 60 })?.toISOString()).toBe("2027-01-05T05:00:00.000Z");
    expect(ringAt({ ...base, remind_minutes: 1440 })?.toISOString()).toBe("2027-01-04T06:00:00.000Z");
  });
  it("never rings with no reminder or no day", () => {
    expect(ringAt({ ...base, remind_minutes: null })).toBeNull();
    expect(ringAt({ ...base, due_date: null })).toBeNull();
  });
  it("a snooze wins over the due time", () => {
    expect(ringAt({ ...base, snoozed_until: "2027-01-05T08:15:00Z" })?.toISOString()).toBe("2027-01-05T08:15:00.000Z");
  });
  it("says when it rings in plain words", () => {
    const now = new Date("2027-01-04T07:00:00Z");
    expect(ringWords(ringAt(base), now)).toBe("Rings tomorrow at 09:00");
    expect(ringWords(ringAt({ ...base, due_date: "2027-01-04", due_time: "14:50" }), now)).toBe("Rings today at 14:50");
    expect(ringWords(ringAt({ ...base, due_date: "2027-01-08" }), now)).toBe("Rings on Fri 8 Jan at 09:00");
    expect(ringWords(null, now)).toBe("No reminder");
  });
  it("snoozing until tomorrow means 08:00 Kampala", () => {
    expect(snoozeUntil("tomorrow", new Date("2027-01-04T21:30:00Z")).toISOString()).toBe("2027-01-06T05:00:00.000Z");
    expect(snoozeUntil("10m", new Date("2027-01-04T07:00:00Z")).toISOString()).toBe("2027-01-04T07:10:00.000Z");
  });
  it("names days relative to today", () => {
    expect(dayWords("2027-01-03", "2027-01-04")).toBe("yesterday");
    expect(dayWords("2027-01-04", "2027-01-04")).toBe("today");
  });
});

describe("days in a repeat series", () => {
  it("starts on its own day and never before it", () => {
    expect(occursOn("day", "2027-01-04", null, "2027-01-04")).toBe(true);
    expect(occursOn("day", "2027-01-04", null, "2027-01-03")).toBe(false);
    expect(occursOn("none", "2027-01-04", null, "2027-01-05")).toBe(false);
  });
  it("weekdays skip Saturday and Sunday", () => {
    // 8 January 2027 is a Friday.
    expect(occursOn("weekdays", "2027-01-08", null, "2027-01-09")).toBe(false);
    expect(occursOn("weekdays", "2027-01-08", null, "2027-01-10")).toBe(false);
    expect(occursOn("weekdays", "2027-01-08", null, "2027-01-11")).toBe(true);
  });
  it("every week keeps the weekday", () => {
    expect(occursOn("week", "2027-01-04", null, "2027-01-18")).toBe(true);
    expect(occursOn("week", "2027-01-04", null, "2027-01-17")).toBe(false);
  });
  it("every month on the 31st falls on the last day of shorter months", () => {
    expect(occursOn("month", "2027-01-31", 31, "2027-02-28")).toBe(true);
    expect(occursOn("month", "2027-01-31", 31, "2027-03-28")).toBe(false);
    expect(occursOn("month", "2027-01-31", 31, "2027-03-31")).toBe(true);
    expect(occursOn("month", "2027-01-31", 31, "2027-04-30")).toBe(true);
  });
});

describe("repeating to-dos ring on every occurrence, ticked or not", () => {
  const daily = { due_date: "2027-01-01", due_time: null as string | null, remind_minutes: 0 as number | null, snoozed_until: null as string | null, repeat: "day" as const, repeat_dom: null };
  it("an unticked daily to-do rings again today", () => {
    // 10:00 in Kampala on 4 January, three days after its day.
    expect(ringAt(daily, new Date("2027-01-04T07:00:00Z"))?.toISOString()).toBe("2027-01-04T06:00:00.000Z");
  });
  it("before today's time it points at today's ring, not yesterday's", () => {
    const now = new Date("2027-01-04T05:00:00Z");
    expect(ringAt(daily, now)?.toISOString()).toBe("2027-01-04T06:00:00.000Z");
    expect(ringWords(ringAt(daily, now), now)).toBe("Rings today at 09:00");
  });
  it("says it rang while the ring is under 12 hours old", () => {
    const now = new Date("2027-01-04T07:00:00Z");
    expect(ringWords(ringAt(daily, now), now)).toBe("Rang today at 09:00");
  });
  it("weekdays: on Saturday the next ring is Monday", () => {
    const t = { ...daily, due_date: "2027-01-08", repeat: "weekdays" as const };
    expect(ringAt(t, new Date("2027-01-09T07:00:00Z"))?.toISOString()).toBe("2027-01-11T06:00:00.000Z");
  });
  it("every week with a day's notice rings the day before each one", () => {
    const t = { ...daily, due_date: "2027-01-04", due_time: "14:00", remind_minutes: 1440, repeat: "week" as const };
    expect(ringAt(t, new Date("2027-01-10T12:00:00Z"))?.toISOString()).toBe("2027-01-10T11:00:00.000Z");
  });
  it("every month on the 31st rings on 28 February", () => {
    const t = { ...daily, due_date: "2027-01-31", repeat: "month" as const, repeat_dom: 31 };
    expect(ringAt(t, new Date("2027-02-28T07:00:00Z"))?.toISOString()).toBe("2027-02-28T06:00:00.000Z");
  });
  it("a snooze holds back today's ring, then the next day rings as usual", () => {
    const t = { ...daily, snoozed_until: "2027-01-04T07:10:00Z" };
    expect(ringAt(t, new Date("2027-01-04T07:00:00Z"))?.toISOString()).toBe("2027-01-04T07:10:00.000Z");
    expect(ringAt(t, new Date("2027-01-04T07:15:00Z"))?.toISOString()).toBe("2027-01-04T07:10:00.000Z");
    expect(ringAt(t, new Date("2027-01-05T07:00:00Z"))?.toISOString()).toBe("2027-01-05T06:00:00.000Z");
  });
  it("a to-do that does not repeat still rings once", () => {
    const t = { ...daily, repeat: "none" as const };
    expect(ringAt(t, new Date("2027-01-04T07:00:00Z"))?.toISOString()).toBe("2027-01-01T06:00:00.000Z");
  });
});
