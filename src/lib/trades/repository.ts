import "server-only";

import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/supabase/session";
import { readTradeById, readTradePage } from "./queries";

export async function listTrades(page?: string | string[]) {
  const owner = await requireUser();
  return readTradePage(await createClient(), owner, page);
}

export async function getTradeById(id: string) {
  const owner = await requireUser();
  return readTradeById(await createClient(), owner, id);
}
