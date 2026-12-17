"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { insertTrade, type CreationResult } from "@/lib/trades/create";
import { verifiedUserId } from "@/lib/supabase/claims";
import { readTradeById } from "@/lib/trades/queries";
import { updateTrade, type UpdateResult } from "@/lib/trades/update";
import {
  removeTrade,
  unconfirmedDelete,
  type DeleteResult,
} from "@/lib/trades/delete";

function refreshTradeViews() {
  revalidatePath("/");
  revalidatePath("/analytics");
  revalidatePath("/journal");
}

export async function createTrade(form: FormData): Promise<CreationResult> {
  try {
    const result = await insertTrade(await createClient(), form);
    if (result.ok) refreshTradeViews();
    return result;
  } catch {
    return {
      ok: false,
      message:
        "Could not confirm the save. Check trade history before trying again.",
    };
  }
}

export async function viewTrade(id: string) {
  try {
    const client = await createClient();
    const owner = await verifiedUserId(client);
    if (!owner || typeof id !== "string") return null;
    const result = await readTradeById(client, owner, id);
    if (result.kind !== "ok" || !result.data) return null;
    const { input, createdAt, updatedAt } = result.data;
    return { input, createdAt, updatedAt };
  } catch {
    return null;
  }
}

async function save(
  mode: "edit" | "close",
  id: string,
  version: string,
  form: FormData,
): Promise<UpdateResult> {
  try {
    const result = await updateTrade(
      await createClient(),
      mode,
      id,
      version,
      form,
    );
    if (result.ok) refreshTradeViews();
    return result;
  } catch {
    return {
      ok: false,
      message:
        "Could not confirm changes. Check trade history before retrying.",
    };
  }
}

export async function editTrade(id: string, version: string, form: FormData) {
  return save("edit", id, version, form);
}
export async function closeTrade(id: string, version: string, form: FormData) {
  return save("close", id, version, form);
}

export async function deleteTrade(
  id: string,
  version: string,
): Promise<DeleteResult> {
  try {
    const result = await removeTrade(await createClient(), id, version);
    if (result.ok) refreshTradeViews();
    return result;
  } catch {
    return unconfirmedDelete;
  }
}
