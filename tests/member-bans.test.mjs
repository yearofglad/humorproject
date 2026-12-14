import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("ban and unban preserve history, block activity and restrict administrative changes", async () => {
  const db = new PGlite();
  const q = (sql, args = []) => db.query(sql, args);
  const admin = "00000000-0000-4000-9000-000000000001";
  const member = "00000000-0000-4000-9000-000000000002";
  const otherAdmin = "00000000-0000-4000-9000-000000000003";
  async function role(name, id = "") {
    await db.exec("reset role");
    await q("select set_config('request.jwt.claim.sub',$1,false)", [id]);
    await db.exec(`set role ${name}`);
  }
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls; create role supabase_auth_admin;
      create schema auth; create schema storage;
      grant usage on schema auth,storage to anon,authenticated,service_role;
      grant usage on schema public to supabase_auth_admin;
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      create function storage.foldername(text) returns text[] language sql immutable as $$ select string_to_array($1,'/') $$;
      create table auth.users(id uuid primary key,email text);
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
      alter table storage.objects enable row level security;
      grant select,insert,update,delete on storage.objects to anon,authenticated,service_role;
    `);
    for (const file of (await readdir(new URL("../supabase/migrations/", import.meta.url))).filter(file => file.endsWith(".sql")).sort()) {
      await db.exec(await readFile(new URL("../supabase/migrations/" + file, import.meta.url), "utf8"));
    }
    for (const [index, id] of [admin, member, otherAdmin].entries()) {
      await q("insert into auth.users values($1,$2)", [id, `ban-test-${index}@example.com`]);
    }
    await db.exec("update profiles set first_name='Test',last_name='Person'");
    await q("update profiles set is_superadmin=true where id in($1,$2)", [admin, otherAdmin]);
    await role("service_role");
    const caption = (await q("select id from captions where generation_id is not null or editorial_generation_id is not null limit 1")).rows[0].id;
    await role("authenticated", member);
    await q("insert into caption_votes(caption_id,user_id,value) values($1,$2,1)", [caption, member]);
    await role("service_role");
    await assert.rejects(q("select admin_set_member_ban($1,$2,true)", [member, admin]), /FORBIDDEN/);
    await assert.rejects(q("select admin_set_member_ban($1,$1,true)", [admin]), /SELF_BAN/);
    await q("select admin_set_member_ban($1,$2,true)", [admin, member]);
    assert.equal((await q("select is_banned from profiles where id=$1", [member])).rows[0].is_banned, true);
    assert.equal((await q("select count(*)::int as n from caption_votes where user_id=$1", [member])).rows[0].n, 1);
    await assert.rejects(q("select reserve_generation($1,'city','','test','system','describe')", [member]), /ACCOUNT_BANNED/);
    await assert.rejects(q("update caption_votes set value=-1 where user_id=$1", [member]), /ACCOUNT_BANNED/);
    await role("authenticated", member);
    assert.equal((await q("select * from captions")).rows.length, 0);
    assert.equal((await q("select * from caption_votes")).rows.length, 0);
    await q("update profiles set bio='Blocked' where id=$1", [member]);
    await assert.rejects(q("update profiles set is_banned=false where id=$1", [member]), /permission denied/);
    await assert.rejects(q("select admin_set_member_ban($1,$1,false)", [member]), /permission denied/);
    await assert.rejects(q("insert into storage.objects(bucket_id,name) values('avatars',$1)", [member + "/blocked.webp"]), /row-level security/);
    await role("service_role");
    assert.equal((await q("select bio from profiles where id=$1", [member])).rows[0].bio, "");
    await q("select admin_set_member_ban($1,$2,true)", [admin, otherAdmin]);
    await assert.rejects(q("select admin_set_member_ban($1,$2,false)", [otherAdmin, member]), /FORBIDDEN/);
    await q("select admin_set_member_ban($1,$2,false)", [admin, member]);
    await role("authenticated", member);
    await q("update caption_votes set value=-1 where user_id=$1", [member]);
    await q("update profiles set bio='Back again' where id=$1", [member]);
    assert.equal((await q("select value from caption_votes where user_id=$1", [member])).rows[0].value, -1);
    await role("service_role");
    const generation = await q("select reserve_generation($1,'city','','test','system','describe') as id", [member]);
    assert.ok(generation.rows[0].id);
    assert.equal((await q("select count(*)::int as n from admin_catalog_events where entity='member_bans'")).rows[0].n, 3);
  } finally {
    await db.close();
  }
});
