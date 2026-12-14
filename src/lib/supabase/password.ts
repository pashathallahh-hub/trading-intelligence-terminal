import { createClient } from "./client";

export async function signIn(email: string, password: string) {
  email = email.trim();
  if (!email || !password) return "Enter your email and password.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return "Enter a valid email address.";

  try {
    const { data, error } = await createClient().auth.signInWithPassword({
      email,
      password,
    });
    if (!error && data.session) return null;
    if (error?.status === 429)
      return "Too many attempts. Wait a moment and try again.";
    if (error?.status === 400 || error?.status === 422)
      return "Check your email and password and try again.";
  } catch {
    // Keep network and provider details out of the UI.
  }
  return "Sign-in is unavailable. Please try again shortly.";
}

export async function signOut() {
  const { error } = await createClient().auth.signOut({ scope: "local" });
  return !error;
}
