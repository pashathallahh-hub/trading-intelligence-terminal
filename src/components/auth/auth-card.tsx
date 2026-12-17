import type { ReactNode } from "react";
import { LockKeyhole, TrendingUp } from "lucide-react";
import { Card } from "@/components/ui/card";
import { workspace } from "@/lib/workspace";

export function AuthCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-[25rem]">
        <div className="mb-6 flex items-center justify-center gap-3 text-sm font-semibold">
          <span className="grid size-9 place-items-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
            <TrendingUp className="size-5" aria-hidden="true" />
          </span>
          {workspace.name}
        </div>
        <Card className="p-6 shadow-xl shadow-black/10 sm:p-8">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-2 mb-6 text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
          {children}
        </Card>
        <p className="mt-5 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <LockKeyhole className="size-3.5" aria-hidden="true" />
          Private workspace
        </p>
      </div>
    </main>
  );
}
