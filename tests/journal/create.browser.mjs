// Optional offline browser check: node --test tests/journal/create.browser.mjs
// Uses the runtime's Playwright + Chromium and the esbuild installed with tsx.
// The in-memory bundle replaces the Next router and Server Action. No app URL,
// environment file, session or database is needed.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { build } from "esbuild";

const { chromium } = createRequire(import.meta.url)("playwright");

async function journalPage(t, component) {
  const bundle = await build({
    bundle: true,
    write: false,
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `
        import { createRoot } from "react-dom/client";
        import { AddTradeDialog } from "@/components/journal/add-trade-dialog";
        import { TradeActions } from "@/components/journal/trade-actions";
        import { DeleteTradeDialog } from "@/components/journal/delete-trade-dialog";
        import { JournalFeedback } from "@/components/journal/journal-feedback";
        createRoot(document.getElementById("root")).render(${component});
      `,
    },
    plugins: [
      {
        name: "offline-actions",
        setup(builder) {
          builder.onResolve(
            {
              filter:
                /^(next\/navigation|@\/app\/\(terminal\)\/journal\/actions)$/,
            },
            ({ path }) => ({ path, namespace: "fixture" }),
          );
          builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({
            contents: `
          export const useRouter = () => ({replace: path => window.destination = path});
          export function deleteTrade(id,version){
            window.submissions.push({id,version});
            return new Promise(resolve=>window.finish=resolve);
          }
          export const viewTrade = async () => window.detail;
          export const editTrade = (id,version,form) => createTrade(form);
          export const closeTrade = editTrade;
          export function createTrade(form) {
            window.submissions.push(Object.fromEntries(form));
            return new Promise(resolve => window.finish = resolve);
          }
        `,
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
  const page = await browser.newPage({
    offline: true,
    timezoneId: "America/New_York",
  });
  page.setDefaultTimeout(5000);
  await page.setContent('<div id="root"></div>');
  await page.evaluate(() => {
    window.submissions = [];
  });
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  return page;
}
test("Create Trade guards pending saves, retains failed input and navigates after confirmation", async (t) => {
  const page = await journalPage(t, "<AddTradeDialog />");
  const button = (name) => page.getByRole("button", { name, exact: true });
  const field = (name) => page.locator(`[name="${name}"]`);
  await button("Add Trade").click();
  await button("Save Trade").click();
  assert.equal(await page.evaluate(() => window.submissions.length), 0);
  await field("symbol").fill("btcusdt");
  await page.getByRole("radio", { name: "LONG" }).check();
  await field("initialMarginUsdt").fill("20");
  await field("leverage").fill("5");
  await field("entryPrice").fill("100000");
  await field("openedAt").fill("2026-06-02T08:00");
  await field("notes").fill("Keep this draft");
  await page.getByRole("radio", { name: "CLOSED" }).check();
  await field("exitPrice").fill("105000");
  await field("closedAt").fill("2026-06-02T09:00");
  await page.getByText("+5.00000000").waitFor();
  await button("Save Trade").dblclick();
  assert.ok(await button("Saving…").isDisabled());
  await page.keyboard.press("Escape");
  assert.ok(await page.getByRole("dialog").isVisible());
  assert.equal(await page.evaluate(() => window.submissions.length), 1);
  await page.evaluate(() => window.finish({ ok: false, message: "Rejected" }));
  await page.getByText("Rejected").waitFor();
  assert.equal(await field("notes").inputValue(), "Keep this draft");
  assert.equal(await field("exitPrice").inputValue(), "105000");
  assert.equal(await field("symbol").inputValue(), "BTCUSDT");
  await page.getByRole("radio", { name: "OPEN" }).check();
  await button("Save Trade").click();
  const submitted = await page.evaluate(() => window.submissions[1]);
  assert.equal(submitted.status, "OPEN");
  assert.equal("closedAt" in submitted || "exitPrice" in submitted, false);
  await page.evaluate(() => window.finish({ ok: true, page: 2 }));
  await page.getByText("Trade saved.").waitFor();
  assert.equal(await page.getByRole("dialog").count(), 0);
  assert.equal(
    await page.evaluate(() => window.destination),
    "/journal?page=2",
  );
  await button("Add Trade").click();
  assert.equal(await field("symbol").inputValue(), "");
  await button("Cancel").click();
  assert.equal(await page.evaluate(() => window.submissions.length), 2);
});

test("View, Edit and Close dialogs preserve corrections and require historical confirmation", async (t) => {
  const page = await journalPage(
    t,
    `<JournalFeedback>
 <TradeActions id="one" symbol="BTCUSDT" status="OPEN"/>
 <TradeActions id="two" symbol="ETHUSDT" status="CLOSED"/>
 </JournalFeedback>`,
  );
  await page.setViewportSize({ width: 390, height: 844 });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const field = (name) => page.locator(`[name="${name}"]`);
  await page.evaluate(() => {
    window.detail = {
      createdAt: "2026-06-01T10:00:00.012345Z",
      updatedAt: "2026-06-01T10:00:00.456789Z",
      input: {
        symbol: "BTCUSDT",
        side: "LONG",
        status: "OPEN",
        entryPrice: "100000.000000000000000001",
        leverage: 5,
        initialMarginUsdt: "20",
        openedAt: "2026-06-01T10:00:00.123Z",
        notes: "Initial notes",
      },
    };
  });
  await button("View BTCUSDT trade").click();
  await page.getByText("Initial notes").waitFor();
  await page.keyboard.press("Escape");
  await button("Edit BTCUSDT trade").click();
  assert.equal(
    await field("entryPrice").inputValue(),
    "100000.000000000000000001",
  );
  assert.equal(await field("openedAt").inputValue(), "2026-06-01T17:00:00.123");
  assert.equal(await field("notes").inputValue(), "Initial notes");
  await field("notes").fill("Corrected");
  await button("Save Changes").dblclick();
  assert.equal(await page.evaluate(() => window.submissions.length), 1);
  await page.evaluate(() => window.finish({ ok: false, message: "Conflict" }));
  await page.getByText("Conflict").waitFor();
  assert.equal(await field("notes").inputValue(), "Corrected");
  await button("Cancel").click();
  await button("Close BTCUSDT trade").click();
  await field("exitPrice").fill("105000");
  await field("closedAt").fill("2026-06-01T18:00");
  await page.getByText("+5.00000000").waitFor();
  await button("Close Trade").dblclick();
  assert.equal(await page.evaluate(() => window.submissions.length), 2);
  await page.evaluate(() => window.finish({ ok: true, page: null }));
  await page.getByText("Trade closed.").waitFor();
  await page.evaluate(() =>
    Object.assign(window.detail.input, {
      symbol: "ETHUSDT",
      status: "CLOSED",
      exitPrice: "105000",
      closedAt: "2026-06-01T11:00:00Z",
    }),
  );
  assert.equal(await button("Close ETHUSDT trade").count(), 0);
  await button("Edit ETHUSDT trade").click();
  await button("Save Changes").click();
  await page
    .getByText("Confirm the historical correction before saving.")
    .waitFor();
  assert.equal(await page.evaluate(() => window.submissions.length), 2);
  await field("confirmHistory").check();
  await button("Save Changes").click();
  assert.equal(
    await page.evaluate(() => window.submissions[2].confirmHistory),
    "yes",
  );
  await page.evaluate(() => window.finish({ ok: true, page: 2 }));
  await page.getByText("Trade updated.").waitFor();
  assert.equal(
    await page.evaluate(() => window.destination),
    "/journal?page=2",
  );
});

test("Delete requires confirmation, maintains keyboard focus and guards repeated clicks on mobile", async (t) => {
  const page = await journalPage(
    t,
    `<JournalFeedback>
 <DeleteTradeDialog trade={{id:"one",symbol:"BTCUSDT",side:"LONG",status:"CLOSED",openedAt:"2026-06-01T20:30:00Z",grossPnl:"+12.3",updatedAt:"2026-06-02T01:00:00.123456+00:00",previousPage:1}}/>
 <DeleteTradeDialog trade={{id:"two",symbol:"ETHUSDT",side:"SHORT",status:"OPEN",openedAt:"2026-05-30T01:00:00Z",grossPnl:null,updatedAt:"other",previousPage:null}}/>
 </JournalFeedback>`,
  );
  await page.setViewportSize({ width: 360, height: 640 });
  const button = (name) => page.getByRole("button", { name });
  const dialog = page.getByRole("alertdialog");
  const trigger = button(/^Delete BTCUSDT/);
  const submitted = () => page.evaluate(() => window.submissions);
  await button(/^Delete ETHUSDT/).click();
  assert.doesNotMatch(await dialog.innerText(), /Gross P|BTCUSDT/);
  await button("Cancel").click();
  await trigger.focus();
  await page.keyboard.press("Enter");
  await dialog.waitFor();
  await page.waitForFunction(
    () => document.activeElement?.textContent === "Cancel",
  );
  const text = await dialog.innerText();
  for (const value of [
    "BTCUSDT",
    "LONG",
    "CLOSED",
    "2026-06-02 03:30:00 WIB",
    "+12.3 USDT",
    "cannot be undone",
  ])
    assert.ok(text.includes(value));
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await page.waitForFunction(() =>
    document.activeElement
      ?.getAttribute("aria-label")
      ?.startsWith("Delete BTCUSDT"),
  );
  assert.deepEqual(await submitted(), []);
  await trigger.click();
  await button("Delete Trade").dblclick();
  assert.ok(await button("Deleting…").isDisabled());
  assert.ok(await button("Cancel").isDisabled());
  await page.keyboard.press("Escape");
  assert.ok(await dialog.isVisible());
  assert.deepEqual(await submitted(), [
    { id: "one", version: "2026-06-02T01:00:00.123456+00:00" },
  ]);
  await page.evaluate(() =>
    window.finish({ ok: false, message: "Trade changed." }),
  );
  await page.getByText("Trade changed.").waitFor();
  assert.equal(await page.getByText("Trade deleted.").count(), 0);
  await button("Delete Trade").click();
  await page.evaluate(() => window.finish({ ok: true }));
  await page.getByText("Trade deleted.").waitFor();
  assert.equal(await dialog.count(), 0);
  assert.equal(await page.evaluate(() => window.destination), "/journal");
});
