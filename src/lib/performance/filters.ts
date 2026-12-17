import { normalizeSymbol } from "@/validation/symbol";
import { periodBounds, presets, type Period } from "./periods";

export function strategyKey(value?: string | null) {
  return value?.trim().toLowerCase() || null;
}

export type ReportRequest =
  { scope: "overview" } | { scope: "analytics"; search?: string };

export function reportFilters(request: ReportRequest, now: Date) {
  const params = new URLSearchParams(
    request.scope === "analytics" ? request.search : "",
  );
  for (const key of params.keys()) {
    if (
      !["period", "from", "to", "symbol", "direction", "strategy"].includes(
        key,
      ) ||
      params.getAll(key).length !== 1
    )
      throw new RangeError("Invalid reporting parameters");
  }
  const period = params.get("period") ?? "all";
  if (!presets.some((p) => p === period))
    throw new RangeError("Invalid period");
  const bounds = periodBounds(
    period as Period,
    now,
    params.get("from") ?? undefined,
    params.get("to") ?? undefined,
  );
  const direction = params.get("direction");
  if (direction !== null && direction !== "LONG" && direction !== "SHORT")
    throw new RangeError("Invalid direction");
  const symbol = params.has("symbol")
    ? normalizeSymbol(params.get("symbol")!)
    : null;
  const raw = params.get("strategy");
  // undefined = all strategies, null = unassigned. A literal "Unassigned" is a named strategy.
  let strategy: string | null | undefined;
  if (raw === "unassigned") strategy = null;
  else if (raw !== null) {
    if (!raw.startsWith("name:") || !strategyKey(raw.slice(5)))
      throw new RangeError("Invalid strategy");
    strategy = strategyKey(raw.slice(5));
  }
  return { bounds, direction, symbol, strategy };
}
export type ReportFilters = ReturnType<typeof reportFilters>;
