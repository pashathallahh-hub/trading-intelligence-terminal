import type { SupabaseClient } from "@supabase/supabase-js";

export async function verifiedUserId(client: SupabaseClient) {
  try {
    const { data, error } = await client.auth.getClaims();
    const claims = data?.claims;
    if (
      error ||
      !claims?.sub ||
      claims.role !== "authenticated" ||
      claims.is_anonymous
    ) {
      return null;
    }
    return claims.sub;
  } catch {
    // Invalid cookies or an unavailable verifier must never unlock a page.
    return null;
  }
}
