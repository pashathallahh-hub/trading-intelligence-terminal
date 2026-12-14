import assert from "node:assert/strict";
import { test } from "node:test";

const baseUrl = process.env.TERMINAL_TEST_BASE_URL ?? "http://127.0.0.1:3000";
const routes = [
  { path: "/", title: "Overview", emptyState: "No closed trades yet" },
  {
    path: "/analytics",
    title: "Performance Analytics",
    emptyState: "No results to analyze",
  },
  {
    path: "/journal",
    title: "Trading Journal",
    emptyState: "No trades recorded",
  },
  { path: "/settings", title: "Settings", emptyState: "Reporting preferences" },
];

for (const { path, title, emptyState } of routes) {
  test(`${path} serves the ${title} shell`, async () => {
    const response = await fetch(new URL(path, baseUrl), {
      signal: AbortSignal.timeout(10_000),
    });
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, new RegExp(`<h1[^>]*>${title}</h1>`));
    assert.ok(html.includes(emptyState), "renders the initial page state");

    for (const { path: link } of routes) {
      assert.ok(html.includes(`href="${link}"`), `includes a link to ${link}`);
    }
    assert.match(
      html,
      new RegExp(
        `<a\\b(?=[^>]*\\bhref="${path}")(?=[^>]*\\baria-current="page")`,
      ),
    );
  });
}
