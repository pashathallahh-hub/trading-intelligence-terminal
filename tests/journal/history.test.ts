import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import {
  JournalHistory,
  JournalLoading,
} from "../../src/components/journal/journal-history";
import { TradeTable } from "../../src/components/journal/trade-table";
import { fromTradeListRow } from "../../src/lib/trades/mapper";
import type { JournalResult } from "../../src/lib/trades/queries";

function render(result: JournalResult) {
  return renderToStaticMarkup(createElement(JournalHistory, { result }));
}

test("the Overview recent table stays independent of journal data and controls", () => {
  const html = renderToStaticMarkup(
    createElement(TradeTable, { recent: true }),
  );
  assert.match(html, /Recent trades/);
  assert.match(html, /No closed trades yet/);
  assert.doesNotMatch(
    html,
    /Initial Margin|Trade history pagination|Gross P&amp;L/,
  );
});

test("only a successful zero count renders the empty journal", () => {
  const empty = render({ kind: "ok", data: { page: 1, total: 0, trades: [] } });
  assert.match(empty, /No trades recorded/);
  assert.doesNotMatch(empty, /Trade history pagination/);
  const loading = renderToStaticMarkup(createElement(JournalLoading));
  assert.match(loading, /Loading trade history/);
  assert.doesNotMatch(loading, /No trades recorded/);
  const expired = render({ kind: "expired" });
  assert.match(expired, /session expired/);
  assert.match(expired, /href="\/login"/);
  const outside = render({ kind: "out-of-range" });
  assert.match(outside, /Go to first page/);
  assert.doesNotMatch(expired + outside, /No trades recorded/);
});

test("journal renders exact prices, derived exposure, gross results and Jakarta dates", () => {
  const row = {
    id: crypto.randomUUID(),
    user_id: crypto.randomUUID(),
    updated_at: "2026-01-01T02:00:00.000001Z",
    symbol: "ETHUSDT",
    side: "LONG",
    status: "OPEN",
    strategy: null,
    leverage: "5",
    initial_margin_usdt: "20.00000000",
    entry_price: "100.000000000000000001",
    exit_price: null,
    opened_at: "2026-01-01T17:01:00Z",
    closed_at: null,
  } as const;
  const trades = [
    fromTradeListRow(row),
    ...["105", "95", row.entry_price].map((exit_price) =>
      fromTradeListRow({
        ...row,
        id: crypto.randomUUID(),
        status: "CLOSED",
        closed_at: "2026-01-02T17:01:00Z",
        exit_price,
      }),
    ),
  ];
  const html = render({ kind: "ok", data: { page: 2, total: 29, trades } });
  assert.match(html, /Gross P&amp;L/);
  assert.doesNotMatch(html, /Before Fees &amp; Funding/);
  assert.match(html, /100\.000000000000000001/);
  assert.match(html, />5×<\/td>/);
  assert.match(html, />100<\/td>/);
  assert.match(html, /2026-01-02<span[^>]+>00:01:00/);
  const rows = html.split("<tbody")[1].split("</tr>");
  assert.match(rows[0], /OPEN.*?—/);
  assert.match(rows[1], /text-positive">\+5</);
  assert.match(rows[2], /text-negative">-5</);
  assert.match(rows[3], /font-medium">0</);
  assert.match(html, /Page 2 of 2/);
  assert.match(html, /href="\/journal\?page=1"/);
  assert.doesNotMatch(html, /href="\/journal\?page=3"|No trades recorded/);
});
