"use client";

import { createBrowserClient } from "@supabase/ssr";

import { getSupabaseConfig } from "./env";

export function createClient() {
  const { url, publishableKey } = getSupabaseConfig();
  return createBrowserClient(url, publishableKey, {
    auth: { detectSessionInUrl: false },
    cookieOptions: {
      sameSite: "lax",
      secure:
        typeof window !== "undefined" && window.location.protocol === "https:",
    },
  });
}
