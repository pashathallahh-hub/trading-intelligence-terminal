import { ChevronDown, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

export function FilterPlaceholder({
  icon: Icon,
  label,
}: {
  icon: LucideIcon;
  label: string;
}) {
  return (
    <Button
      variant="outline"
      disabled
      className="min-w-28 justify-between text-muted-foreground"
    >
      <Icon aria-hidden="true" />
      {label}
      <ChevronDown aria-hidden="true" className="ml-1 size-3" />
    </Button>
  );
}
