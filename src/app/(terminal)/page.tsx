import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Overview } from "@/components/performance/overview";
import { Button } from "@/components/ui/button";
import {
  getOpenTradeCount,
  getPerformanceReport,
} from "@/lib/performance/repository";
import { requireUser } from "@/lib/supabase/session";

async function Dashboard() {
  const [report, open] = await Promise.all([
    getPerformanceReport("overview"),
    getOpenTradeCount(),
  ]);
  return <Overview report={report} open={open} />;
}

export default async function OverviewPage() {
  await requireUser();
  return (
    <>
      <PageHeader
        title="Overview"
        description="All time · Realized gross P&L before fees and funding."
        action={
          <Button asChild variant="outline">
            <Link href="/journal">
              Open journal
              <ArrowRight
                aria-hidden="true"
                className="text-muted-foreground"
              />
            </Link>
          </Button>
        }
      />
      <Suspense
        fallback={
          <p
            role="status"
            className="py-20 text-center text-sm text-muted-foreground"
          >
            Loading performance…
          </p>
        }
      >
        <Dashboard />
      </Suspense>
    </>
  );
}
