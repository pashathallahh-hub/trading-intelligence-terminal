import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { loadReport } from "./report";
import { readOpenCount } from "./queries";

// React cache is scoped to a server render. Use primitive keys, never shared session state.
export const getPerformanceReport = cache(
  async (scope: "overview" | "analytics", search = "") => {
    try {
      return await loadReport(
        await createClient(),
        scope === "overview" ? { scope } : { scope, search },
      );
    } catch {
      return { kind: "unavailable" } as const;
    }
  },
);

export const getOpenTradeCount = cache(async () => {
  try {
    return await readOpenCount(await createClient());
  } catch {
    return { kind: "unavailable" } as const;
  }
});
