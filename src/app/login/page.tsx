import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth/auth-card";
import { PasswordForm } from "@/components/auth/password-form";
import { currentUserId } from "@/lib/supabase/session";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await currentUserId()) redirect("/");
  return (
    <AuthCard
      title="Sign in"
      description="Enter your email and password to access the terminal."
    >
      <PasswordForm />
    </AuthCard>
  );
}
