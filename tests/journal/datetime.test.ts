import assert from "node:assert/strict";
import { test } from "node:test";
import {
  fromJakartaLocal,
  toJakartaLocal,
} from "../../src/lib/trades/datetime";

test("WIB form values convert to UTC across midnight, year and leap day boundaries", () => {
  assert.equal(
    fromJakartaLocal("2026-01-01T00:00"),
    "2025-12-31T17:00:00.000Z",
  );
  assert.equal(
    fromJakartaLocal("2024-03-01T06:59:59.999"),
    "2024-02-29T23:59:59.999Z",
  );
  assert.equal(
    toJakartaLocal("2026-01-31T17:00:00Z"),
    "2026-02-01T00:00:00.000",
  );
  assert.equal(
    toJakartaLocal("2026-01-31T12:00:00.001-05:00"),
    "2026-02-01T00:00:00.001",
  );
});

test("unchanged values preserve the original offset, formatting and precision", () => {
  for (const original of [
    "2026-01-31T17:00:00.120+00:00",
    "2026-02-01T00:00:00.12+07:00",
    "2026-01-31T17:00Z",
  ]) {
    assert.equal(
      fromJakartaLocal(toJakartaLocal(original), original),
      original,
    );
  }
  assert.equal(
    fromJakartaLocal("2026-02-01T00:00", "2026-01-31T17:00:00.000+00:00"),
    "2026-01-31T17:00:00.000+00:00",
  );
  assert.equal(
    fromJakartaLocal("2026-02-01T00:00:00.12", "2026-01-31T17:00:00.120Z"),
    "2026-01-31T17:00:00.120Z",
  );
  assert.equal(
    fromJakartaLocal("2026-02-01T00:00:00.121", "2026-01-31T17:00:00.120Z"),
    "2026-01-31T17:00:00.121Z",
  );
});

test("reject impossible dates, ambiguous stored times and excess trade time precision", () => {
  for (const value of [
    "",
    "2026-02-29T12:00",
    "2026-02-01T24:00",
    "2026-01-01T12:00Z",
    "2026-01-01T12:00+07:00",
    "2026-01-01T12:00:00.0001",
  ]) {
    assert.throws(() => fromJakartaLocal(value), /datetime-local/);
  }
  for (const value of [
    "2026-01-01T12:00",
    "2026-02-29T12:00Z",
    "2026-01-01T12:00:00.123456Z",
  ]) {
    assert.throws(() => toJakartaLocal(value), /timestamp/);
  }
});
