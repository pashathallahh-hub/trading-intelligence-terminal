import type { ReactNode } from "react";
import { TerminalShell } from "@/components/layout/terminal-shell";
import { requireUser } from "@/lib/supabase/session";

export default async function TerminalLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireUser();
  return <TerminalShell>{children}</TerminalShell>;
}
