"use client";

import { useRouter } from "next/navigation";
import { createContext, useState, useEffect } from "react";

// Keep feedback mounted when a corrected opening time moves a row off this page.
export const TradeSaved = createContext<
  (message: string, page: number | null) => void
>(() => {});

export function JournalFeedback({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [notice, setNotice] = useState<{ message: string } | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);
  function saved(message: string, page: number | null) {
    setNotice({ message });
    if (page) router.replace(page === 1 ? "/journal" : `/journal?page=${page}`);
  }
  return (
    <TradeSaved.Provider value={saved}>
      {children}
      <div role="status">
        {notice && (
          <div className="fixed right-4 bottom-4 z-50 rounded-lg border border-border bg-popover px-4 py-3 text-sm text-positive shadow-lg">
            {notice.message}
          </div>
        )}
      </div>
    </TradeSaved.Provider>
  );
}
