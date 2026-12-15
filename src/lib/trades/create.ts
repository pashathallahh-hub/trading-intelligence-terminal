import type { SupabaseClient } from "@supabase/supabase-js";
import { verifiedUserId } from "@/lib/supabase/claims";
import type { TradeRow } from "@/types/journal";
import { validateTradeForm, type TradeErrors } from "@/validation/create-trade";
import { toTradeFields, TRADE_SELECT } from "./mapper";
import { matches, journalPage } from "./write";

export type CreationResult =
  | { ok: true; page: number | null }
  | { ok: false; message: string; errors?: TradeErrors };

const unconfirmed = {
  ok: false,
  message:
    "Could not confirm the save. Check trade history before trying again.",
} as const;

export async function insertTrade(
  client: SupabaseClient,
  form: FormData,
): Promise<CreationResult> {
  const owner = await verifiedUserId(client);
  if (!owner)
    return {
      ok: false,
      message: "Could not verify your session. Sign in again.",
    };
  if (!(form instanceof FormData))
    return { ok: false, message: "Invalid trade form." };
  const { errors, input } = validateTradeForm(form);
  if (!input)
    return { ok: false, message: "Check the highlighted fields.", errors };

  try {
    const { data, error, status } = await client
      .from("trades")
      .insert({ ...toTradeFields(input), user_id: owner })
      .select(TRADE_SELECT)
      .abortSignal(AbortSignal.timeout(15000))
      .single()
      .overrideTypes<TradeRow, { merge: false }>();
    if (error && status >= 400 && status < 500) {
      return {
        ok: false,
        message:
          status === 401
            ? "Your session expired. Sign in again."
            : "Trade could not be saved. Check your details and try again.",
      };
    }
    if (error || status !== 201 || !data || !matches(data, owner, input))
      return unconfirmed;
    return {
      ok: true,
      page: await journalPage(client, owner, input.openedAt, data.id),
    };
  } catch {
    return unconfirmed;
  }
}
