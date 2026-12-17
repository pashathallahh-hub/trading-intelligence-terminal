import { Suspense } from "react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Analytics } from "@/components/performance/analytics";
import { getPerformanceReport } from "@/lib/performance/repository";
import { requireUser } from "@/lib/supabase/session";

export const metadata: Metadata = { title: "Performance Analytics" };

async function Results({ search }: { search: string }) {
  const report = await getPerformanceReport("analytics", search);
  return <Analytics search={search} report={report} />;
}

export default async function AnalyticsPage({
  searchParams,
}: PageProps<"/analytics">) {
  await requireUser();
  // Preserve duplicates so the shared validator rejects ambiguous URLs.
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (value !== undefined)
      for (const part of [value].flat()) params.append(key, part);
  }
  const search = params.toString();
  return (
    <>
      <PageHeader
        title="Performance Analytics"
        description="Gross P&L — Before Fees & Funding · Closed trades in USDT · Asia/Jakarta (WIB)"
      />
      <Suspense
        key={search}
        fallback={
          <p
            role="status"
            className="py-20 text-center text-sm text-muted-foreground"
          >
            Loading performance…
          </p>
        }
      >
        <Results search={search} />
      </Suspense>
    </>
  );
}
