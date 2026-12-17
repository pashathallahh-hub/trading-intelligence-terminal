import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";
import { signIn, signOut } from "../../src/lib/supabase/password";
import { proxy } from "../../src/proxy";

// This test process uses the real SSR SDK with a closed, in-memory Auth transport.
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://fixture.invalid";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
const email = "owner@example.invalid";
const user = { id: crypto.randomUUID(), email, role: "authenticated" };
const encode = (obj: unknown) =>
  Buffer.from(JSON.stringify(obj)).toString("base64url");
function session(seconds = 3600) {
  const exp = Math.floor(Date.now() / 1000) + seconds;
  const claims = { sub: user.id, role: user.role, exp };
  // HS256 makes getClaims verify through the mocked Auth user endpoint.
  const jwt = [
    encode({ alg: "HS256", typ: "JWT" }),
    encode(claims),
    encode("fixture"),
  ].join(".");
  return {
    user,
    access_token: jwt,
    refresh_token: "test-refresh",
    expires_at: exp,
    expires_in: seconds,
    token_type: "bearer",
  };
}
const valid = session();
const invalid = () =>
  Response.json(
    { code: "invalid_credentials", message: "private provider detail" },
    { status: 400 },
  );

function mockAuth(t: import("node:test").TestContext, account = user) {
  return t.mock.method(
    globalThis,
    "fetch",
    async (input: string, init: RequestInit) => {
      const url = new URL(input);
      assert.equal(url.origin, "https://fixture.invalid");
      if (url.pathname === "/auth/v1/token") {
        const body = JSON.parse(String(init.body));
        if (url.searchParams.get("grant_type") === "refresh_token") {
          return body.refresh_token === valid.refresh_token
            ? Response.json(valid)
            : invalid();
        }
        return url.searchParams.get("grant_type") === "password" &&
          body.email === email &&
          body.password === "test password"
          ? Response.json(valid)
          : invalid();
      }
      if (url.pathname === "/auth/v1/user") {
        return new Headers(init.headers).get("authorization") ===
          `Bearer ${valid.access_token}`
          ? Response.json(account)
          : invalid();
      }
      if (
        url.pathname === "/auth/v1/logout" &&
        url.searchParams.get("scope") === "local"
      )
        return new Response(null, { status: 204 });
      throw new Error("Unexpected request in Auth test");
    },
  );
}

function request(path: string, data?: typeof valid) {
  const req = new NextRequest("https://terminal.invalid" + path);
  if (data) req.cookies.set("sb-fixture-auth-token", "base64-" + encode(data));
  return req;
}

test("missing and malformed credentials fail before any request", async (t) => {
  const fetch = mockAuth(t);
  assert.match((await signIn("", "password")) ?? "", /email and password/);
  assert.match((await signIn(email, "")) ?? "", /email and password/);
  assert.match((await signIn("bad", "password")) ?? "", /valid email/);
  assert.equal(fetch.mock.callCount(), 0);
});

test("invalid sign-in is sanitized, successful sign-in persists and logout clears the cookie", async (t) => {
  const calls = mockAuth(t);
  const jar = new Map<string, string>();
  const document = {
    get cookie() {
      return [...jar].map(([name, value]) => name + "=" + value).join("; ");
    },
    set cookie(text: string) {
      const [name, value] = text.split(";")[0].split("=");
      if (value) jar.set(name, value);
      else jar.delete(name);
    },
  };
  const window = {
    document,
    location: new URL("https://terminal.invalid/login"),
    addEventListener() {},
    removeEventListener() {},
  };
  const channel = globalThis.BroadcastChannel;
  Object.assign(globalThis, { window, document, BroadcastChannel: undefined });
  t.after(() => {
    globalThis.BroadcastChannel = channel;
    Reflect.deleteProperty(globalThis, "window");
    Reflect.deleteProperty(globalThis, "document");
  });
  assert.equal(
    await signIn(email, "wrong"),
    "Check your email and password and try again.",
  );
  assert.equal(jar.size, 0);
  assert.equal(await signIn(email, "test password"), null);
  assert.ok(jar.has("sb-fixture-auth-token"));
  assert.ok(await signOut());
  assert.equal(jar.size, 0);
  assert.equal(calls.mock.callCount(), 3);
});

const protectedPaths = ["/", "/analytics", "/journal", "/settings"];

for (const invited of [false, true]) {
  test(`verified sessions can access every protected page (invitation history: ${invited})`, async (t) => {
    const account = invited
      ? { ...user, invited_at: "2020-01-01T00:00:00Z" }
      : user;
    mockAuth(t, account);
    const data = { ...valid, user: account };
    for (const path of protectedPaths) {
      const response = await proxy(request(path, data));
      assert.equal(response.headers.get("x-middleware-next"), "1");
      assert.match(response.headers.get("cache-control") ?? "", /no-store/);
    }
    const login = await proxy(
      request("/login?next=https://example.invalid", data),
    );
    assert.equal(login.headers.get("location"), "https://terminal.invalid/");
  });
}

test("proxy rejects absent or unverified sessions on every protected page", async (t) => {
  mockAuth(t);
  for (const data of [
    undefined,
    { ...valid, access_token: valid.access_token + "abc" },
  ]) {
    for (const path of protectedPaths) {
      const response = await proxy(request(path, data));
      assert.equal(
        response.headers.get("location"),
        "https://terminal.invalid/login",
      );
    }
  }
});

test("refresh propagates cookies on normal and redirected requests", async (t) => {
  mockAuth(t);
  for (const path of ["/settings", "/login"]) {
    const req = request(path, session(-60));
    const response = await proxy(req);
    assert.equal(response.status, path === "/login" ? 303 : 200);
    const cookie = response.cookies.get("sb-fixture-auth-token");
    assert.ok(cookie?.value);
    assert.equal(req.cookies.get(cookie.name)?.value, cookie.value);
    assert.match(response.headers.get("cache-control") ?? "", /no-store/);
    assert.equal(response.headers.get("pragma"), "no-cache");
  }
});
