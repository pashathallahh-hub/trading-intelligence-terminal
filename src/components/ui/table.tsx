import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

export function Table(props: ComponentProps<"table">) {
  return (
    <table
      data-slot="table"
      {...props}
      className={cn("w-full text-sm", props.className)}
    />
  );
}

export function TableHeader(props: ComponentProps<"thead">) {
  return <thead data-slot="table-header" {...props} />;
}

export function TableBody(props: ComponentProps<"tbody">) {
  return <tbody data-slot="table-body" {...props} />;
}

export function TableRow({ className, ...props }: ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn("border-b border-border", className)}
      {...props}
    />
  );
}

export function TableHead({ className, ...props }: ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      scope="col"
      className={cn(
        "h-10 whitespace-nowrap px-4 text-left text-xs font-medium text-muted-foreground sm:px-5",
        className,
      )}
      {...props}
    />
  );
}
