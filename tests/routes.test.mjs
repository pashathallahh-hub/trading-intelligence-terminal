import assert from "node:assert/strict";
import { test } from "node:test";

const baseUrl = process.env.TERMINAL_TEST_BASE_URL ?? "http://127.0.0.1:3000";
function request(path, options = {}) {
  return fetch(new URL(path, baseUrl), {
    redirect: "manual",
    signal: AbortSignal.timeout(10000),
    ...options,
  });
}

for (const path of ["/", "/analytics", "/journal", "/settings"]) {
  test(`${path} redirects signed-out visitors before rendering`, async () => {
    const response = await request(path);
    assert.equal(response.status, 303);
    assert.equal(
      new URL(response.headers.get("location"), baseUrl).pathname,
      "/login",
    );
    assert.match(response.headers.get("cache-control"), /no-store/);
    assert.doesNotMatch(
      await response.text(),
      /No trades recorded|No closed trades|Reporting preferences/,
    );
  });
}

test("sign-in form is public and offers no registration", async () => {
  const response = await request("/login");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /type="email"/);
  assert.match(html, /type="password"/);
  assert.match(html, /Show password/);
  assert.match(html, /Sign in/);
  assert.match(html, /autocomplete="current-password"/i);
  assert.doesNotMatch(
    html,
    /Sign up|Register|invit|new-password|aria-label="Primary"/i,
  );
});

for (const path of ["/invite", "/set-password", "/auth/confirm"]) {
  test(`${path} is unavailable`, async () => {
    const response = await request(path);
    assert.equal(response.status, 404);
    assert.equal(response.headers.has("set-cookie"), false);
  });
}

test("the former confirmation endpoint cannot accept a POST", async () => {
  const response = await request("/auth/confirm", { method: "POST" });
  assert.equal(response.status, 404);
  assert.equal(response.headers.has("set-cookie"), false);
});
