import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("trade ownership and API grants in isolated PostgreSQL", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  // Substitute only the Supabase prerequisites. Apply the actual migrations.
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to authenticated, anon;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  `);
  for (const name of [
    "20261214000000_create_trades",
    "20261214000100_trades_owner_policies",
  ]) {
    await db.exec(await readFile(`supabase/migrations/${name}.sql`, "utf8"));
  }

  const a = crypto.randomUUID(),
    b = crypto.randomUUID();
  await db.query("insert into auth.users values ($1), ($2)", [a, b]);
  const identity = async (id: string) => {
    await db.exec("reset role; set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [
      id,
    ]);
  };
  const insert = (owner: string) =>
    db.query(
      `insert into public.trades
    (user_id,symbol,side,initial_margin_usdt,leverage,entry_price,opened_at)
    values ($1,'BTCUSDT','LONG',20,5,100000,now())`,
      [owner],
    );
  const denied = (operation: Promise<unknown>) =>
    assert.rejects(operation, { code: "42501" });
  const owners = async () =>
    (
      await db.query<{ user_id: string }>("select user_id from public.trades")
    ).rows.map((row) => row.user_id);
  const policies = await db.query(
    "select cmd from pg_policies where schemaname='public' and tablename='trades' and roles='{authenticated}' order by cmd",
  );
  assert.deepEqual(
    policies.rows,
    ["DELETE", "INSERT", "SELECT", "UPDATE"].map((cmd) => ({ cmd })),
  );

  await identity(b);
  await insert(b);
  await identity(a);
  await insert(a);
  assert.deepEqual(await owners(), [a]);
  await denied(insert(b));
  await denied(db.query("update trades set user_id=$1", [b]));
  for (const field of ["id", "created_at", "updated_at"]) {
    await denied(db.query(`update trades set ${field} = default`));
  }
  assert.equal(
    (
      await db.query(
        "update trades set notes='other' where user_id=$1 returning id",
        [b],
      )
    ).rows.length,
    0,
  );
  assert.equal(
    (await db.query("delete from trades where user_id=$1 returning id", [b]))
      .rows.length,
    0,
  );
  assert.equal(
    (await db.query("update trades set notes='own' returning id")).rows.length,
    1,
  );
  assert.equal(
    (await db.query("delete from trades returning id")).rows.length,
    1,
  );
  await identity(b);
  assert.deepEqual(await owners(), [b]);
  assert.deepEqual((await db.query("select notes from trades")).rows, [
    { notes: null },
  ]);

  await db.exec("reset role; reset request.jwt.claim.sub; set role anon");
  await denied(owners());
  await denied(insert(a));
  await denied(db.query("update trades set notes=null"));
  await denied(db.query("delete from trades"));
  await db.exec("reset role; set role service_role");
  await denied(owners());
});
