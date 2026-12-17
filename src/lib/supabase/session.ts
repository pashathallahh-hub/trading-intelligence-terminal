import { cache } from "react";
import { redirect } from "next/navigation";
import { verifiedUserId } from "./claims";
import { createClient } from "./server";

// React caches only within this render. Layouts can persist across navigations.
export const currentUserId = cache(async () =>
  verifiedUserId(await createClient()),
);

export async function requireUser() {
  const id = await currentUserId();
  if (!id) redirect("/login");
  return id;
}
