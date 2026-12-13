import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { validateBio } from "../lib/profile-validation.ts";

test("bio can be cleared, trims whitespace, and rejects oversized or non-text input", () => {
  assert.equal(validateBio("  Pizza after class.  "), "Pizza after class.");
  assert.equal(validateBio(""), "");
  assert.equal(validateBio("a".repeat(160)), "a".repeat(160));
  assert.equal(validateBio("a".repeat(161)), null);
  assert.equal(validateBio(null), null);
});

test("bio migration preserves owner-only edits and blocks privilege changes", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role authenticated;
      create table public.profiles (id text primary key, is_superadmin boolean default false);
      insert into public.profiles(id) values ('owner'), ('other');
      alter table public.profiles enable row level security;
      grant select on public.profiles to authenticated;
      create policy own_profile on public.profiles for all to authenticated
        using (id = current_setting('test.user_id')) with check (id = current_setting('test.user_id'));
    `);
    await db.exec(await readFile(new URL("../supabase/migrations/20261213214711_profile_bio.sql", import.meta.url), "utf8"));
    assert.deepEqual((await db.query("select distinct bio from profiles")).rows, [{ bio: "" }]);
    await db.exec("set role authenticated; set test.user_id = 'owner'");
    await db.exec("update profiles set bio = 'Campus photographer.' where id = 'owner'");
    await db.exec("update profiles set bio = 'Wrong owner' where id = 'other'");
    await assert.rejects(db.exec("update profiles set is_superadmin = true where id = 'owner'"), /permission denied/);
    await assert.rejects(db.query("update profiles set bio = $1 where id = 'owner'", ["a".repeat(161)]), /check constraint/);
    await db.exec("reset role");
    assert.deepEqual((await db.query("select bio from profiles where id = 'owner'")).rows, [{ bio: "Campus photographer." }]);
    assert.deepEqual((await db.query("select bio from profiles where id = 'other'")).rows, [{ bio: "" }]);
  } finally {
    await db.close();
  }
});
