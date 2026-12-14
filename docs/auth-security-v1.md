# Private authentication and trade ownership

Trading Intelligence Terminal V1 is for one owner. Use a dedicated Supabase project with **only the intended owner's account**. The app accepts a verified, non-anonymous authenticated session from that project. It has no hardcoded owner ID or separate owner setting. Another confirmed account could sign in if one existed.

## Supabase Dashboard setup

1. Configure the two public settings in the [setup guide](supabase-setup.md). Use a Next.js server with HTTPS in production.
2. In **Authentication → Sign In / Providers**, enable the **Email** provider for password login. Disable **Allow new users to sign up**, **anonymous sign-ins** and unused providers. Save and verify these settings. Public signups must be disabled at the provider because the Auth API is accessible independently of the UI.
3. Open **Authentication → Users → Add user → Create new user**. Enter your email and a strong, unique password. Select **Auto Confirm User** to create a confirmed owner account. If the confirmed owner already exists, use that account. Verify that it is the only user.
4. Open `/login` and sign in with your email and password. No invitation, email verification link, OTP or callback is required. The app has no registration, password setup, password change or user management feature. Supabase controls password changes through its own Auth API. Review its password security settings separately.
5. Reload each protected page while signed in. Sign out and verify that visiting any protected page returns you to `/login`.

Authentication works before the trades table exists. When deployed, the four [ownership policies](../DATABASE_SCHEMA.md) restrict authenticated trade access to the user's own rows as defense in depth. They do not limit how many accounts can sign in. Applying the migrations requires separate approval.

## Sessions

- The browser calls `signInWithPassword` and navigates to `/` on success. Sign-out uses `signOut({ scope: "local" })`, clears the current browser session on success and returns to `/login`. Other sessions remain active. An issued access token may remain valid until expiry.
- Supabase SSR uses host-only, path-wide SameSite=Lax cookies. The browser SDK needs JavaScript access to these cookies, so they are not HttpOnly. Avoid third-party scripts. Keep cookies, passwords and authorization headers out of logs and monitoring tools.
- Next.js 16 runs `src/proxy.ts` on `/`, `/analytics`, `/journal`, `/settings` and `/login`. It validates claims with `getClaims()`, forwards refreshed cookies and marks responses private and non-cacheable, including redirects. Signed-in users visiting `/login` go to `/`. The terminal layout and each protected page also check claims on the server with a request-scoped React cache.

## Verification

Run `npm test` for financial tests, isolated SDK tests with simulated Auth responses and the PGlite ownership test. The latter creates disposable PostgreSQL roles, a minimal auth.users and a simulated auth.uid(), then runs both real migrations. It tests user isolation, protected columns and denied anonymous access.

Run `npm run build`, then `npm start` and `npm run test:smoke` from a second terminal. The HTTP checks cover signed-out redirects, the login form and missing routes. These checks do not verify live accounts, Dashboard settings or hosted database permissions.
