"use client";

import { LogOut } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/supabase/password";

export function LogoutButton() {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function logout() {
    setPending(true);
    try {
      if (await signOut()) {
        window.location.replace("/login");
        return;
      }
    } catch {
      // Do not claim success when we cannot confirm sign-out.
    }
    setFailed(true);
    setPending(false);
  }

  return (
    <div>
      <Button
        className="w-full justify-start"
        variant="ghost"
        onClick={logout}
        disabled={pending}
      >
        <LogOut aria-hidden="true" />
        {pending ? "Signing out…" : "Sign out"}
      </Button>
      {failed && (
        <p role="alert" className="text-xs text-destructive">
          Sign-out could not be confirmed. Reload and try again.
        </p>
      )}
    </div>
  );
}
