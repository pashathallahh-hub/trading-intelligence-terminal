import { Globe2, Layers3 } from "lucide-react";
import { requireUser } from "@/lib/supabase/session";
import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { workspace } from "@/lib/workspace";

export const metadata: Metadata = { title: "Settings" };

const preferences = [
  {
    id: "account",
    title: "Account",
    description: "Trading scope for this journal.",
    icon: Layers3,
    values: [
      { label: "Instrument", value: workspace.instrument },
      { label: "Trade entry", value: "Manual" },
    ],
  },
  {
    id: "reporting",
    title: "Reporting preferences",
    description: "Default settings for performance reports.",
    icon: Globe2,
    values: [
      { label: "Reporting currency", value: workspace.reportingCurrency },
      { label: "Reporting timezone", value: workspace.reportingTimeZone },
    ],
  },
];

export default async function SettingsPage() {
  await requireUser();
  return (
    <>
      <PageHeader
        title="Settings"
        description="View the account scope and reporting defaults for this workspace."
      />
      <div className="grid max-w-5xl items-start gap-4 sm:gap-5 min-[1150px]:grid-cols-2">
        {preferences.map(({ id, title, description, icon: Icon, values }) => (
          <section key={id} aria-labelledby={id}>
            <Card>
              <header className="flex items-center gap-3 px-4 py-4 sm:px-5">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-accent text-muted-foreground">
                  <Icon aria-hidden="true" className="size-4" />
                </span>
                <div>
                  <h2 id={id} className="text-sm font-semibold">
                    {title}
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {description}
                  </p>
                </div>
              </header>
              <dl className="divide-y divide-border border-t border-border">
                {values.map(({ label, value }) => (
                  <div
                    key={label}
                    className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-4 py-3 text-sm sm:px-5"
                  >
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="font-medium text-foreground">{value}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          </section>
        ))}
      </div>
    </>
  );
}
