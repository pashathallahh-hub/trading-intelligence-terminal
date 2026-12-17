import { fromJakartaLocal, toJakartaLocal } from "@/lib/trades/datetime";

export const presets = [
  "all",
  "today",
  "last-7",
  "last-30",
  "this-month",
  "last-month",
  "this-year",
  "custom",
] as const;
export type Period = (typeof presets)[number];
export type Bounds =
  { start: string; end: string } | { start: null; end: null };

function calendarDate(day: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day.startsWith("0000"))
    throw new RangeError("Invalid calendar date");
  const date = new Date(day + "T00:00:00Z");
  if (date.toISOString().slice(0, 10) !== day)
    throw new RangeError("Invalid calendar date");
  return date;
}

// UTC methods here operate on calendar labels. Apply WIB only at the edges.
function shift(day: string, days: number, months = 0) {
  const d = calendarDate(day);
  d.setUTCMonth(d.getUTCMonth() + months);
  d.setUTCDate(d.getUTCDate() + days);
  const iso = d.toISOString();
  if (!/^\d{4}-/.test(iso)) throw new RangeError("Unsupported date");
  return iso.slice(0, 10);
}

export function periodBounds(
  period: Period,
  now: Date,
  from?: string,
  to?: string,
): Bounds {
  if (period !== "custom" && (from !== undefined || to !== undefined))
    throw new RangeError("Unexpected custom dates");
  if (period === "all") return { start: null, end: null };
  const today = toJakartaLocal(now.toISOString()).slice(0, 10);
  const first = today.slice(0, 7) + "-01";
  let start: string, end: string;
  switch (period) {
    case "today":
    case "last-7":
    case "last-30":
      start = shift(
        today,
        period === "today" ? 0 : period === "last-7" ? -6 : -29,
      );
      end = shift(today, 1);
      break;
    case "this-month":
      start = first;
      end = shift(first, 0, 1);
      break;
    case "last-month":
      start = shift(first, 0, -1);
      end = first;
      break;
    case "this-year":
      start = today.slice(0, 4) + "-01-01";
      end = shift(start, 0, 12);
      break;
    case "custom":
      if (!from || !to || from > to) throw new RangeError("Invalid range");
      calendarDate(from);
      start = from;
      end = shift(to, 1);
      break;
    default:
      throw new RangeError("Invalid period");
  }
  return {
    start: fromJakartaLocal(start + "T00:00"),
    end: fromJakartaLocal(end + "T00:00"),
  };
}

export function monthKeys(first: string, last: string) {
  const keys: string[] = [];
  for (
    let month = first;
    month <= last;
    month = shift(month + "-01", 0, 1).slice(0, 7)
  ) {
    keys.push(month);
    if (month === last) break;
  }
  return keys;
}

export function overviewMonths(now: Date) {
  const month = toJakartaLocal(now.toISOString()).slice(0, 7);
  return monthKeys(shift(month + "-01", 0, -11).slice(0, 7), month);
}
