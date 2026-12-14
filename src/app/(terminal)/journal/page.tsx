import { ArrowLeftRight, ListFilter, Plus, Search, Tags } from "lucide-react";
import { requireUser } from "@/lib/supabase/session";
import type { Metadata } from "next";

import { TradeTable } from "@/components/journal/trade-table";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FilterPlaceholder } from "@/components/ui/filter-placeholder";
import { Input } from "@/components/ui/input";

export const metadata: Metadata = { title: "Trading Journal" };

export default async function JournalPage() {
  await requireUser();
  return (
    <>
      <PageHeader
        title="Trading Journal"
        description="Review your perpetual positions and fills."
        action={
          <Button disabled>
            <Plus aria-hidden="true" />
            Add Trade
          </Button>
        }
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
        <TradeTable />
      </div>
    </>
  );
}
