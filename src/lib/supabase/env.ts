// Direct references let Next.js inline public values in the browser bundle.
export function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!url) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL. See docs/supabase-setup.md.",
    );
  }
  if (!publishableKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. See docs/supabase-setup.md.",
    );
  }

  const project = URL.parse(url);
  if (
    !project ||
    project.protocol !== "https:" ||
    project.username ||
    project.password ||
    project.search ||
    project.hash
  ) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL must be the HTTPS project URL from Supabase Connect.",
    );
  }
  if (!publishableKey.startsWith("sb_publishable_")) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be a Supabase Publishable Key.",
    );
  }

  return { url, publishableKey };
}
