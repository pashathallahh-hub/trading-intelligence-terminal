"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function AnalyticsError({ reset }: { reset: () => void }) {
  return (
    <Card className="space-y-4 p-6 text-sm">
      <p role="alert">The performance report could not be displayed.</p>
      <Button variant="outline" onClick={reset}>
        Retry
      </Button>
    </Card>
  );
}
