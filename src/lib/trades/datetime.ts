import { timestamp } from "@/validation/timestamp";

// Modern Jakarta civil time is fixed at UTC+07:00. Never parse an offsetless
// datetime-local value in the device's timezone.
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export function toJakartaLocal(instant: string): string {
  const utc = timestamp("timestamp", instant);
  return new Date(utc.getTime() + WIB_OFFSET_MS).toISOString().slice(0, -1);
}

export function fromJakartaLocal(
  local: string,
  original?: string | null,
): string {
  if (typeof local !== "string")
    throw new TypeError("datetime-local is required");
  const instant = timestamp("datetime-local", local + "+07:00");
  // Browsers can normalize trailing zeroes or omit seconds in form controls.
  if (
    original != null &&
    timestamp("original", original).getTime() === instant.getTime()
  ) {
    return original;
  }
  return instant.toISOString();
}
