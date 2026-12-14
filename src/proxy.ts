import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseConfig } from "@/lib/supabase/env";
import { verifiedUserId } from "@/lib/supabase/claims";

export async function proxy(request: NextRequest) {
  const { url, publishableKey } = getSupabaseConfig();
  // Collect every write, including removed chunks, before choosing a response.
  const pending = new NextResponse();
  const client = createServerClient(url, publishableKey, {
    cookieOptions: {
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(changes, headers) {
        for (const { name, value, options } of changes) {
          if (value) request.cookies.set(name, value);
          else request.cookies.delete(name);
          pending.cookies.set(name, value, options);
        }
        for (const [name, value] of Object.entries(headers)) {
          pending.headers.set(name, value);
        }
      },
    },
  });
  const userId = await verifiedUserId(client);
  const login = request.nextUrl.pathname === "/login";
  let response: NextResponse;
  if ((!userId && !login) || (userId && login)) {
    const destination = request.nextUrl.clone();
    destination.pathname = userId ? "/" : "/login";
    destination.search = "";
    response = NextResponse.redirect(destination, 303);
  } else {
    response = NextResponse.next({ request });
  }
  for (const cookie of pending.cookies.getAll()) response.cookies.set(cookie);
  for (const [name, value] of pending.headers) {
    if (name !== "set-cookie") response.headers.set(name, value);
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/", "/login", "/analytics", "/journal", "/settings"],
};
