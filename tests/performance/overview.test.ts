import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Overview } from "../../src/components/performance/overview";
import { loadReport } from "../../src/lib/performance/report";
import { readOpenCount } from "../../src/lib/performance/queries";
import { fixture, sample } from "./fixture";

type Props = ComponentProps<typeof Overview>;
function render(
  report: Props["report"],
  open: Props["open"] = { kind: "ok", data: 0 },
) {
  return renderToStaticMarkup(createElement(Overview, { report, open }));
}
const now = new Date("2026-01-15T00:00:00Z");
async function overview(size: number, options?: Parameters<typeof fixture>[1]) {
  const { client } = fixture(size, options);
  return loadReport(client, { scope: "overview" }, now);
}

test("empty and OPEN-only reports have zero realized total, unavailable ratios and no chart points", async () => {
  const report = await overview(0);
  for (const open of [0, 42]) {
    const html = render(
      report,
      await readOpenCount(fixture(0, { open }).client),
    );
    assert.match(
      html,
      new RegExp("Open trades <strong[^>]*>" + open + "</strong>"),
    );
    assert.match(html, /No closed trades yet/);
    assert.match(html, /title="0 USDT"/);
    assert.equal(html.match(/Unavailable/g)?.length, 2);
    assert.doesNotMatch(html, /role="slider"|unrealized/i);
  }
});

test("failed and expired reads never show empty or partial reports", async () => {
  const success = await overview(1);
  for (const html of [
    render(await overview(1, { marker: () => null })),
    render(success, { kind: "unavailable" }),
    render({ kind: "inconsistent" }),
  ]) {
    assert.match(html, /role="alert"/);
    assert.match(html, /Retry/);
    assert.doesNotMatch(html, /No closed trades|Win rate|Open trades/);
  }
  assert.match(render({ kind: "unauthenticated" }), /href="\/login"/);
});

test("all-time KPIs use compact amounts, one-decimal win rate and two-decimal factor", async () => {
  const html = render(
    await overview(3, {
      row: (i) => ({
        ...sample(i),
        exit_price: ["105.23456789", "103", "100"][i],
      }),
    }),
  );
  assert.match(html, /title="2.23456789 USDT"[^>]*>\+2.2</);
  assert.match(html, />3<\/p>/);
  assert.match(html, />33.3%</);
  assert.match(html, />1.74</);
  assert.match(html, /\+5.2</);
  assert.match(render(await overview(1)), /No losing trades/);
});

test("one step per simultaneous close, latest five by descending time then id, no controls", async () => {
  const html = render(
    await overview(7, {
      row: (i) => ({
        ...sample(i),
        strategy: "Entry" + i,
        closed_at: sample(Math.floor(i / 2)).closed_at,
      }),
    }),
  );
  assert.match(html, /Cumulative gross P&amp;L"[^>]*aria-valuemax="4"/);
  assert.match(html, /d="M0 100 H12.5 V/);
  assert.deepEqual(
    html.match(/>Entry\d</g),
    [6, 5, 4, 3, 2].map((i) => ">Entry" + i + "<"),
  );
  assert.match(html, /2026-01-01 07:15:00 WIB/);
  assert.match(html, /href="\/journal"[^>]*>View All/);
  assert.doesNotMatch(html, /Edit|Delete|Actions/);
});

test("12 WIB months separate missing months and breakeven at Jakarta New Year", async () => {
  const html = render(
    await overview(2, {
      row: (i) => ({
        ...sample(i),
        closed_at: i ? "2025-12-31T17:00:00Z" : "2025-12-31T16:59:59Z",
        exit_price: i ? "100" : "102",
      }),
    }),
  );
  assert.match(html, /Monthly gross P&amp;L"[^>]+aria-valuemax="12"/);
  assert.match(html, /Feb 2025/);
  assert.match(html, /Gaps indicate no trades/);
  assert.match(html, /Jan 2026 · 0 USDT · Breakeven/);
  assert.equal(html.match(/aria-label="Breakeven"/g)?.length, 1);
  const older = render(
    await overview(1, {
      row: (i) => ({ ...sample(i), closed_at: "2025-01-05T00:00:00Z" }),
    }),
  );
  assert.match(older, /No closed trades in the last 12 months/);
  assert.match(older, /Cumulative gross/);
});

test("successful create, edit, close and delete invalidate all consumers, failures invalidate none", async () => {
  const { build } = await import("esbuild");
  const { runInNewContext } = await import("node:vm");
  // Run the actual action wrappers with isolated imports and no network access.
  const bundle = await build({
    entryPoints: ["src/app/(terminal)/journal/actions.ts"],
    platform: "node",
    format: "cjs",
    write: false,
    bundle: true,
    external: ["next/cache", "@/*"],
  });
  const paths: string[] = [];
  let ok = true;
  const mutate = async () => ({ ok });
  const mod = {
    exports: {} as typeof import("../../src/app/(terminal)/journal/actions"),
  };
  runInNewContext(bundle.outputFiles[0].text, {
    module: mod,
    require: () => ({
      createClient: async () => ({}),
      insertTrade: mutate,
      updateTrade: mutate,
      removeTrade: mutate,
      revalidatePath: (path: string) => paths.push(path),
    }),
  });
  const { createTrade, editTrade, closeTrade, deleteTrade } = mod.exports;
  const form = new FormData();
  for (ok of [true, false]) {
    for (const action of [
      () => createTrade(form),
      () => editTrade("id", "v", form),
      () => closeTrade("id", "v", form),
      () => deleteTrade("id", "v"),
    ]) {
      assert.equal((await action()).ok, ok);
      assert.deepEqual(
        paths.splice(0),
        ok ? ["/", "/analytics", "/journal"] : [],
      );
    }
  }
});
