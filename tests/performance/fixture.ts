import { createClient } from "@supabase/supabase-js";
import type { TradeListRow } from "../../src/lib/trades/mapper";

export const owner = crypto.randomUUID();
export function sample(i: number): TradeListRow {
  return {
    id: "00000000-0000-4000-8000-" + (i + 1).toString(16).padStart(12, "0"),
    user_id: owner,
    symbol: i % 3 ? "BTCUSDT" : "ETHUSDT",
    side: i % 2 ? "SHORT" : "LONG",
    initial_margin_usdt: "20.00000000",
    leverage: "5.00",
    entry_price: "100.000000000000000000",
    exit_price: ["105", "102", "100", "96"][i % 4],
    status: "CLOSED",
    opened_at: "2025-01-01T00:00:00Z",
    closed_at: new Date(Date.UTC(2026, 0, 1) + i * 300000).toISOString(),
    strategy: ["Breakout", "  breakout ", null, "Range"][i % 4],
    updated_at: "2026-12-01T01:00:00.123456+00:00",
  };
}

// Real PostgREST request builder with an offline transport. Generate rows lazily
// so the benchmark need not retain a second copy of the synthetic dataset.
export function fixture(
  size: number,
  options: {
    row?: (i: number) => TradeListRow;
    cap?: number;
    signedOut?: boolean;
    open?: number;
    change?: (page: TradeListRow[], start: number, scan: number) => void;
    marker?: (call: number) => number | null;
  } = {},
) {
  const row = options.row ?? sample;
  const requests: URLSearchParams[] = [];
  let markers = 0,
    batches = 0;
  const client = createClient(
    "https://fixture.invalid",
    "sb_publishable_test",
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: {
        fetch: async (input, init) => {
          const request = new Request(input, init);
          const q = new URL(request.url).searchParams;
          requests.push(q);
          if (request.method === "HEAD")
            return new Response(null, {
              headers: { "content-range": "*/" + (options.open ?? 0) },
            });
          if (q.get("select") === "id,updated_at") {
            markers++;
            const count = options.marker ? options.marker(markers) : size;
            const top = size ? row(size - 1) : null;
            return Response.json(
              top ? [{ id: top.id, updated_at: top.updated_at }] : [],
              {
                headers:
                  count === null ? {} : { "content-range": "*/" + count },
              },
            );
          }
          batches++;
          const cursor = q.get("or");
          const start = cursor ? parseInt(cursor.slice(-14, -2), 16) : 0;
          const end = Math.min(
            size,
            start + Math.min(Number(q.get("limit")), options.cap ?? 500),
          );
          const page = Array.from({ length: end - start }, (_, j) =>
            row(start + j),
          );
          options.change?.(page, start, markers);
          return Response.json(page);
        },
      },
    },
  );
  Object.assign(client.auth, {
    getClaims: async () => ({
      data: options.signedOut
        ? null
        : { claims: { sub: owner, role: "authenticated" } },
      error: null,
    }),
  });
  return { client, requests, stats: () => ({ markers, batches }) };
}
