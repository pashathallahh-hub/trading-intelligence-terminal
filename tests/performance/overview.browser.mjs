// Offline layout check after npm run build. Run with
// node --import tsx --test tests/performance/overview.browser.mjs
import assert from "node:assert/strict";
import { existsSync, globSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const { Overview } = require("../../src/components/performance/overview.tsx");
const { fixture } = require("./fixture.ts");
const { loadReport } = require("../../src/lib/performance/report.ts");

test("Overview charts and recent trades fit desktop and narrow screens", async (t) => {
  const css = globSync(".next/static/**/*.css")
    .map((file) => readFileSync(file, "utf8"))
    .join("\n");
  assert.ok(css, "Build the production styles before running this test");
  const report = await loadReport(
    fixture(7).client,
    { scope: "overview" },
    new Date("2026-02-01T00:00:00Z"),
  );
  const body = renderToStaticMarkup(
    createElement(Overview, { report, open: { kind: "ok", data: 3 } }),
  );
  const browser = await chromium.launch({
    executablePath: existsSync("/usr/bin/chromium")
      ? "/usr/bin/chromium"
      : undefined,
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true });
  await page.setContent(
    "<!doctype html><style>" +
      css +
      '</style><main class="@container/main" style="margin:16px">' +
      body +
      "</main>",
  );
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const charts = await page
      .getByRole("slider")
      .evaluateAll((nodes) =>
        nodes.map((node) => node.getBoundingClientRect().top),
      );
    assert.equal(charts.length, 2);
    assert.equal(charts[0] === charts[1], width === 1440);
    assert.equal(await page.locator("tbody tr").count(), 5);
    assert.ok(
      await page
        .getByRole("region", { name: "Recent trades table" })
        .evaluate((node) => node.scrollWidth <= node.clientWidth),
    );
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
});
