import { ArrowLeftRight, ListFilter, Search, Tags } from "lucide-react";
import { requireUser } from "@/lib/supabase/session";
import type { Metadata } from "next";

import { Suspense } from "react";
import {
  JournalHistory,
  JournalLoading,
} from "@/components/journal/journal-history";
import { listTrades } from "@/lib/trades/repository";
import { PageHeader } from "@/components/layout/page-header";
import { JournalFeedback } from "@/components/journal/journal-feedback";
import { AddTradeDialog } from "@/components/journal/add-trade-dialog";
import { Card } from "@/components/ui/card";
import { FilterPlaceholder } from "@/components/ui/filter-placeholder";
import { Input } from "@/components/ui/input";

export const metadata: Metadata = { title: "Trading Journal" };

async function History({ page }: { page?: string | string[] }) {
  return <JournalHistory result={await listTrades(page)} />;
}

export default async function JournalPage({
  searchParams,
}: PageProps<"/journal">) {
  await requireUser();
  const { page } = await searchParams;
  return (
    <>
      <PageHeader
        title="Trading Journal"
        description="Review your open and closed perpetual trades."
        action={<AddTradeDialog />}
      />
      <div className="space-y-4 sm:space-y-5">
        <Card
          className="flex flex-wrap items-center gap-2 p-3"
          role="group"
          aria-label="Journal search and filters"
        >
          <div className="relative w-full sm:max-w-64">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground"
            />
            <Input
              type="search"
              aria-label="Search trades"
              placeholder="Search trades"
              disabled
              className="pl-9"
            />
          </div>
          <FilterPlaceholder label="Status" icon={ListFilter} />
          <FilterPlaceholder label="Direction" icon={ArrowLeftRight} />
          <FilterPlaceholder label="Strategy" icon={Tags} />
        </Card>
        <JournalFeedback>
          <Suspense key={String(page)} fallback={<JournalLoading />}>
            <History page={page} />
          </Suspense>
        </JournalFeedback>
      </div>
    </>
  );
}
