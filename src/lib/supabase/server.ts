import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { getSupabaseConfig } from "./env";

export async function createClient(responseHeaders?: Headers) {
  const { url, publishableKey } = getSupabaseConfig();
  const cookieStore = await cookies();

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet, cacheHeaders) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch (error) {
          // Server Components have a read-only cookie store. Stage 4C handles refresh.
          if (
            error instanceof Error &&
            error.message.startsWith(
              "Cookies can only be modified in a Server Action or Route Handler",
            )
          ) {
            return;
          }
          throw error;
        }

        if (responseHeaders) {
          for (const [name, value] of Object.entries(cacheHeaders)) {
            responseHeaders.set(name, value);
          }
        }
      },
    },
  });
}
