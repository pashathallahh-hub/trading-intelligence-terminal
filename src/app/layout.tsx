import "@fontsource-variable/geist";
import "@/app/globals.css";

import type { Metadata } from "next";
import type { ReactNode } from "react";

import { TerminalShell } from "@/components/layout/terminal-shell";
import { workspace } from "@/lib/workspace";

export const metadata: Metadata = {
  title: {
    default: workspace.name,
    template: `%s | ${workspace.name}`,
  },
  description: "Personal Bybit trading journal and performance dashboard.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <TerminalShell>{children}</TerminalShell>
      </body>
    </html>
  );
}
