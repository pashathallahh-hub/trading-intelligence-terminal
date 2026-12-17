# Supabase setup for Next.js 16

Configure Supabase before starting the terminal or building for deployment. See [private authentication](auth-security-v1.md) for Dashboard settings and confirmed owner account setup. The automated unit tests run offline.

## Local setup

1. Use Node.js 22 or 24 and run `npm ci` in the repository root. The lockfile includes `@supabase/supabase-js` for the SDK and `@supabase/ssr` for browser and server cookie handling.
2. If you do not already have `.env.local`, run `cp -n .env.example .env.local`. If it exists, add only the missing entries.
3. Open the project in the Supabase dashboard and select **Connect**. Copy the HTTPS **Project URL** into `NEXT_PUBLIC_SUPABASE_URL`. Copy the **Publishable Key** from Connect or **Project Settings → API Keys** into `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Use the key beginning with `sb_publishable_`.
4. Run `npm run dev` and open [localhost:3000](http://localhost:3000). Restart the development server after edits. Next.js embeds public values at build time, so rebuild after changing them for deployment.

**Never commit `.env.local`.** Keep the tracked template blank. Both values are visible to browsers. Never put a Secret Key, service-role credential or database password in public variables, source code, logs or tests. This setup needs only the two public values. A publishable key does not authorize access to private rows. The [Stage 4A migration](../DATABASE_SCHEMA.md) defines RLS with no policies and revokes API access. Creating a client does not apply the migration.

## Client usage

In a Client Component, import the browser helper. The SSR library reuses its browser client.

```ts
import { createClient } from "@/lib/supabase/client";

const supabase = createClient();
```

In a Server Component or Server Action, call the async helper inside the request. Never share a server client across requests.

```ts
import { createClient } from "@/lib/supabase/server";

const supabase = await createClient();
```

The server helper awaits Next.js cookies. Server Components can read cookies. Server Actions and Route Handlers can also write cookies. In a Route Handler, pass a mutable `Headers` instance to `await createClient(headers)` and include those headers in the returned response so Supabase cache controls accompany cookie writes. Never cache responses that set session cookies.

Stage 4C uses Next.js 16 `src/proxy.ts` for refresh and verifies claims again on the server. The Journal, Overview and Analytics require both migrations in [Trade storage and ownership](../DATABASE_SCHEMA.md). Its Server Actions use the cookie-bound SSR client and verify ownership independently. Local builds and route checks do not test live project connectivity or authenticated sessions.

## Private reporting verification

Use the same confirmed owner and public configuration for all three pages. The server-only repositories read the session from cookies, verify the owner and rely on authenticated RLS. No additional keys, migrations or grants are needed for reporting. Keep public signups and anonymous sign-ins disabled.

A healthy Auth endpoint alone cannot verify trade access. Follow the [read-only reconciliation steps](performance-analytics-v1.md#verification-and-limits) in the owner's authenticated browser. Hosted reconciliation remains pending. Use only isolated fixtures for write tests.
