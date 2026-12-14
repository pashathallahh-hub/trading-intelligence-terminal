"use client";

import {
  BarChart3,
  BookOpen,
  ChevronRight,
  Clock3,
  Layers3,
  LayoutGrid,
  Menu,
  Settings2,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { LogoutButton } from "@/components/auth/logout-button";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { workspace } from "@/lib/workspace";

const navigation = [
  { label: "Overview", href: "/", icon: LayoutGrid },
  { label: "Performance Analytics", href: "/analytics", icon: BarChart3 },
  { label: "Trading Journal", href: "/journal", icon: BookOpen },
  { label: "Settings", href: "/settings", icon: Settings2 },
] as const satisfies ReadonlyArray<{
  label: string;
  href: Route;
  icon: LucideIcon;
}>;

type NavigationItem = (typeof navigation)[number];

function Sidebar({
  activeItem,
  onNavigate,
}: {
  activeItem?: NavigationItem;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <Link
        href="/"
        onClick={onNavigate}
        aria-label={workspace.name}
        className="mx-4 mt-4 flex w-fit max-w-[calc(100%-4rem)] items-center gap-3 rounded-md px-1 py-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:mx-5 lg:max-w-none"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
          <TrendingUp aria-hidden="true" className="size-5" strokeWidth={1.8} />
        </span>
        <span className="text-sm leading-tight font-semibold tracking-[-0.015em] text-foreground">
          Trading Intelligence
          <span className="mt-1 block text-[0.625rem] font-medium tracking-[0.18em] text-muted-foreground uppercase">
            Terminal
          </span>
        </span>
      </Link>

      <nav aria-label="Primary" className="mt-9 space-y-1 px-3 lg:px-4">
        {navigation.map((item) => {
          const { href, icon: Icon, label } = item;
          const active = href === activeItem?.href;

          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-10 items-center gap-3 rounded-lg border border-transparent px-3 text-[0.8125rem] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                active &&
                  "border-primary/15 bg-primary/10 text-primary hover:bg-primary/10 hover:text-primary",
              )}
            >
              <Icon
                aria-hidden="true"
                className="size-4 shrink-0"
                strokeWidth={1.8}
              />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto space-y-3 p-4 pt-8">
        <LogoutButton />
        <div className="flex items-center gap-2.5 rounded-lg border border-border bg-card px-3 py-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-md border border-border bg-accent text-muted-foreground">
            <Layers3 aria-hidden="true" className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-foreground">
              {workspace.exchange}
            </p>
            <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
              {workspace.instrument}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TerminalShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    function closeDrawerOnDesktop(event: MediaQueryListEvent) {
      if (event.matches) {
        setMenuOpen(false);
      }
    }

    desktop.addEventListener("change", closeDrawerOnDesktop);
    return () => desktop.removeEventListener("change", closeDrawerOnDesktop);
  }, []);
  const activeItem = navigation.find(({ href }) =>
    href === "/"
      ? pathname === href
      : pathname === href || pathname.startsWith(href + "/"),
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <a
        href="#main-content"
        className="sr-only z-[60] rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>

      <aside className="sticky top-0 hidden h-dvh flex-col self-start border-r border-border bg-sidebar lg:flex">
        <Sidebar activeItem={activeItem} />
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 border-b border-border bg-background">
          <div className="mx-auto flex h-14 max-w-[100rem] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2.5 text-sm">
              <div className="-ml-2 lg:hidden">
                <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
                  <SheetTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Open navigation"
                    >
                      <Menu aria-hidden="true" />
                    </Button>
                  </SheetTrigger>
                  <SheetContent title="Navigation">
                    <Sidebar
                      activeItem={activeItem}
                      onNavigate={() => setMenuOpen(false)}
                    />
                  </SheetContent>
                </Sheet>
              </div>
              <span className="hidden text-muted-foreground sm:inline">
                Workspace
              </span>
              <ChevronRight
                aria-hidden="true"
                className="hidden size-3.5 text-muted-foreground sm:block"
              />
              <span className="truncate font-medium text-foreground">
                {activeItem?.label ?? workspace.name}
              </span>
            </div>
            <span className="hidden shrink-0 items-center gap-2 text-xs text-muted-foreground min-[400px]:inline-flex">
              <Clock3 aria-hidden="true" className="size-3.5" />
              {workspace.reportingTimeZone}
            </span>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="@container/main mx-auto max-w-[100rem] scroll-mt-16 px-4 pt-6 pb-10 outline-none sm:px-6 sm:pt-8 lg:px-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
