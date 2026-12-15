import type { SupabaseClient } from "@supabase/supabase-js";
import { verifiedUserId } from "@/lib/supabase/claims";
import type { TradeRow } from "@/types/journal";
import { validateClose } from "@/validation/close-trade";
import { validateTradeForm, type TradeErrors } from "@/validation/create-trade";
import { TRADE_SELECT, toTradeFields } from "./mapper";
import { readTradeById } from "./queries";
import { matches, journalPage } from "./write";

export type UpdateResult =
  | { ok: true; page: number | null }
  | { ok: false; message: string; errors?: TradeErrors };
const conflict = {
  ok: false,
  message:
    "Trade changed, closed or unavailable. Reload the journal before trying again.",
} as const;
const failed = {
  ok: false,
  message: "Could not verify the update. Check trade history before retrying.",
} as const;

export async function updateTrade(
  client: SupabaseClient,
  mode: "edit" | "close",
  id: string,
  version: string,
  form: FormData,
): Promise<UpdateResult> {
  try {
    const owner = await verifiedUserId(client);
    if (!owner)
      return {
        ok: false,
        message: "Could not verify your session. Sign in again.",
      };
    if (
      typeof id !== "string" ||
      typeof version !== "string" ||
      !(form instanceof FormData)
    )
      return conflict;
    const current = await readTradeById(client, owner, id);
    if (current.kind !== "ok")
      return { ok: false, message: "Could not load this trade. Try again." };
    const trade = current.data;
    if (!trade || trade.updatedAt !== version) return conflict;
    const original = trade.input;
    if (mode === "close" && original.status !== "OPEN") return conflict;
    if (
      mode === "edit" &&
      original.status === "CLOSED" &&
      (form.getAll("confirmHistory").length !== 1 ||
        form.get("confirmHistory") !== "yes")
    )
      return {
        ok: false,
        message: "Confirm the historical correction before saving.",
      };

    const { input, errors } =
      mode === "close"
        ? validateClose(form, original)
        : validateTradeForm(form);
    if (!input)
      return { ok: false, message: "Check the highlighted fields.", errors };
    if (mode === "edit" && input.status !== original.status)
      return { ok: false, message: "Status cannot be changed by editing." };

    const fields = toTradeFields(input);
    const patch =
      mode === "close"
        ? {
            status: "CLOSED",
            exit_price: fields.exit_price,
            closed_at: fields.closed_at,
          }
        : fields;
    // Recheck all preconditions atomically, including microseconds lost by JS Date.
    const { data, error, status } = await client
      .from("trades")
      .update(patch)
      .eq("id", trade.id)
      .eq("user_id", owner)
      .eq("updated_at", trade.updatedAt)
      .eq("status", original.status)
      .select(TRADE_SELECT)
      .abortSignal(AbortSignal.timeout(15000))
      .overrideTypes<TradeRow[], { merge: false }>();
    if (error || status !== 200 || !Array.isArray(data)) return failed;
    if (!data.length) return conflict;
    const [row] = data;
    if (
      data.length !== 1 ||
      row.id !== trade.id ||
      row.created_at !== trade.createdAt ||
      row.updated_at === version ||
      !matches(row, owner, input)
    )
      return failed;
    return {
      ok: true,
      page:
        mode === "edit" &&
        Date.parse(original.openedAt) !== Date.parse(input.openedAt)
          ? await journalPage(client, owner, input.openedAt, row.id)
          : null,
    };
  } catch {
    return failed;
  }
}
