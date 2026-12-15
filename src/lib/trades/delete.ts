import type { SupabaseClient } from "@supabase/supabase-js";
import { verifiedUserId } from "@/lib/supabase/claims";
import { readTradeById } from "./queries";

export type DeleteResult = { ok: true } | { ok: false; message: string };
const missing = {
  ok: false,
  message:
    "Trade unavailable. It may already have been deleted. Refresh the journal.",
} as const;
const stale = {
  ok: false,
  message:
    "This trade has changed. Refresh the journal and review it before deleting.",
} as const;
export const unconfirmedDelete = {
  ok: false,
  message: "Could not confirm deletion. Check the journal before trying again.",
} as const;

export async function removeTrade(
  client: SupabaseClient,
  id: string,
  version: string,
): Promise<DeleteResult> {
  try {
    const owner = await verifiedUserId(client);
    if (!owner)
      return {
        ok: false,
        message: "Could not verify your session. Sign in again.",
      };
    if (
      typeof id !== "string" ||
      !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id) ||
      typeof version !== "string" ||
      !version
    )
      return {
        ok: false,
        message: "Invalid trade selection. Refresh the journal.",
      };

    const current = await readTradeById(client, owner, id);
    if (current.kind !== "ok")
      return {
        ok: false,
        message: "Could not load the selected trade. Try again.",
      };
    if (!current.data) return missing;
    if (current.data.updatedAt !== version) return stale;
    // Keep the original timestamp text, including all PostgreSQL microseconds.
    const { data, error, status } = await client
      .from("trades")
      .delete()
      .eq("id", current.data.id)
      .eq("user_id", owner)
      .eq("updated_at", version)
      .select("id,user_id,updated_at")
      .abortSignal(AbortSignal.timeout(15000))
      .retry(false);
    if (error || status !== 200 || !Array.isArray(data))
      return unconfirmedDelete;
    if (data.length === 0) {
      // A concurrent change or deletion may have won between the read and DELETE.
      const latest = await readTradeById(client, owner, id);
      if (latest.kind === "ok") {
        if (!latest.data) return missing;
        if (latest.data.updatedAt !== version) return stale;
      }
      return unconfirmedDelete;
    }
    const [deleted] = data;
    if (
      data.length !== 1 ||
      deleted.id !== current.data.id ||
      deleted.user_id !== owner ||
      deleted.updated_at !== version
    )
      return unconfirmedDelete;
    return { ok: true };
  } catch {
    return unconfirmedDelete;
  }
}
