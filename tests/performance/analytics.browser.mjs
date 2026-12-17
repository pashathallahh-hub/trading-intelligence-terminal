// Run with node --test tests/performance/analytics.browser.mjs.
// Exercise the real form offline with a router that only records destinations.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { build } from "esbuild";
const { chromium } = createRequire(import.meta.url)("playwright");

test("Analytics filters round-trip through a URL and reset on desktop and mobile", async (t) => {
  const bundle = await build({
    bundle: true,
    write: false,
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `
 import {createRoot} from "react-dom/client";
 import {AnalyticsFilters} from "@/components/performance/analytics-filters";
 const root=createRoot(document.getElementById("root"));
 window.render=search=>root.render(<AnalyticsFilters key={search} search={search} symbols={["BTCUSDT"]} strategies={["A & B"]}/>);
 window.render("");
 `,
    },
    plugins: [
      {
        name: "offline",
        setup(builder) {
          builder.onResolve({ filter: /^next[/]navigation$/ }, () => ({
            path: "router",
            namespace: "mock",
          }));
          builder.onLoad({ filter: /.*/, namespace: "mock" }, () => ({
            contents:
              "export const useRouter=()=>({push:url=>window.destination=url,refresh:()=>window.destination='refresh'})",
          }));
        },
      },
    ],
  });
  const browser = await chromium.launch({
    executablePath: existsSync("/usr/bin/chromium")
      ? "/usr/bin/chromium"
      : undefined,
  });
  t.after(() => browser.close());
  for (const width of [1440, 320]) {
    const page = await browser.newPage({
      offline: true,
      viewport: { width, height: 900 },
    });
    page.setDefaultTimeout(4000);
    await page.setContent('<div id="root"></div>');
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    const field = (name) => page.locator('[name="' + name + '"]');
    await field("period").selectOption("custom");
    await field("from").fill("2026-01-01");
    await field("to").fill("2026-02-28");
    await field("direction").selectOption("SHORT");
    await field("symbol").fill("BTCUSDT");
    await field("strategy").selectOption("name:A & B");
    await page.getByRole("button", { name: "Apply" }).click();
    const url = new URL(
      await page.evaluate(() => window.destination),
      "https://fixture.invalid",
    );
    assert.equal(url.pathname, "/analytics");
    const expected = {
      period: "custom",
      from: "2026-01-01",
      to: "2026-02-28",
      direction: "SHORT",
      symbol: "BTCUSDT",
      strategy: "name:A & B",
    };
    assert.deepEqual(Object.fromEntries(url.searchParams), expected);
    await field("period").selectOption("today");
    await page.evaluate((search) => window.render(search), url.search.slice(1));
    for (const [key, value] of Object.entries(expected))
      assert.equal(await field(key).inputValue(), value);
    await page.getByRole("button", { name: "Reset Filters" }).click();
    assert.equal(await page.evaluate(() => window.destination), "/analytics");
    await page.close();
  }
});
