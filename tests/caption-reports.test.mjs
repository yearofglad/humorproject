import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("reports preserve evidence, restrict access, deduplicate and permanently remove captions", async () => {
  const db = new PGlite();
  const q = (sql, args = []) => db.query(sql, args);
  const [admin, reporter, poster, secondReporter] = [1,2,3,4].map(n => `00000000-0000-4000-9000-00000000000${n}`);
  async function role(name, id = "") {
    await db.exec("reset role");
    await q("select set_config('request.jwt.claim.sub',$1,false)", [id]);
    await db.exec(`set role ${name}`);
  }
  async function submit(actor, caption, reason = "privacy", details = "Contains a private phone number.") {
    return (await q("select submit_caption_report($1,$2,$3,$4) as id", [actor, caption, reason, details])).rows[0].id;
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
    for (const [index, id] of [admin, reporter, poster, secondReporter].entries()) {
      await q("insert into auth.users values($1,$2)", [id, `report-test-${index}@example.com`]);
    }
    await db.exec("update profiles set first_name='Sample',last_name='Person'");
    await q("update profiles set is_superadmin=true where id=$1", [admin]);
    await role("service_role");
    const generation = (await q("select reserve_generation($1,'city','','test','system','describe') as id", [poster])).rows[0].id;
    const photo = (await q("insert into images(url,description,owner_id) values('/photos/pizza.webp','Pizza',$1) returning id", [poster])).rows[0].id;
    await q("update generations set image_id=$2,image_description='Pizza',caption_prompt='Write a caption' where id=$1", [generation, photo]);
    await q("select save_generated_draft($1,'Original reported text')", [generation]);
    const caption = (await q("select manage_generated_draft($1,$2,'Original reported text',true) as id", [poster, generation])).rows[0].id;
    await q("insert into caption_votes(caption_id,user_id,value) values($1,$2,1)", [caption, reporter]);
    await q("update captions set is_listed=false where id=$1", [caption]);
    await assert.rejects(submit(reporter, caption), /CAPTION_UNAVAILABLE/);
    await q("update captions set is_listed=true where id=$1", [caption]);
    await q("update images set is_published=false where id=$1", [photo]);
    await assert.rejects(submit(reporter, caption), /CAPTION_UNAVAILABLE/);
    await q("update images set is_published=true where id=$1", [photo]);
    const report = await submit(reporter, caption);
    assert.equal(await submit(reporter, caption, "spam", "Duplicate submission"), report);
    const snapshot = (await q("select * from caption_reports where id=$1", [report])).rows[0];
    assert.equal(snapshot.poster_id, poster);
    assert.equal(snapshot.caption_content, "Original reported text");
    assert.equal(snapshot.reason, "privacy");
    await q("update captions set content='Edited after the report' where id=$1", [caption]);
    assert.equal((await q("select caption_content from caption_reports where id=$1", [report])).rows[0].caption_content, "Original reported text");
    await assert.rejects(submit(secondReporter, caption, "unknown"), /INVALID_REPORT/);
    await assert.rejects(submit(secondReporter, caption, "other", ""), /INVALID_REPORT/);
    await assert.rejects(submit(secondReporter, caption, "privacy", "a".repeat(1001)), /INVALID_REPORT/);
    await assert.rejects(q("select admin_resolve_caption_report($1,$2,'remove')", [reporter, report]), /ADMIN_REQUIRED/);
    for (const browserRole of ["anon", "authenticated"]) {
      await role(browserRole, reporter);
      await assert.rejects(q("select * from caption_reports"), /permission denied/);
      await assert.rejects(q("select submit_caption_report($1,$2,'spam','')", [reporter, caption]), /permission denied/);
      await assert.rejects(q("select admin_resolve_caption_report($1,$2,'remove')", [reporter, report]), /permission denied/);
    }
    await role("service_role");
    await q("select admin_resolve_caption_report($1,$2,'dismiss')", [admin, report]);
    assert.equal((await q("select count(*)::int as n from captions where id=$1", [caption])).rows[0].n, 1);
    await assert.rejects(q("select admin_resolve_caption_report($1,$2,'remove')", [admin, report]), /REPORT_ALREADY_REVIEWED/);
    const second = await submit(secondReporter, caption);
    await q("select admin_set_member_ban($1,$2,true)", [admin, poster]);
    await q("select admin_resolve_caption_report($1,$2,'remove')", [admin, second]);
    assert.equal((await q("select count(*)::int as n from captions where id=$1", [caption])).rows[0].n, 0);
    assert.equal((await q("select count(*)::int as n from caption_votes where caption_id=$1", [caption])).rows[0].n, 0);
    const retained = (await q("select * from caption_reports where id=$1", [second])).rows[0];
    assert.equal(retained.caption_id, null);
    assert.equal(retained.original_caption_id, caption);
    assert.equal(retained.poster_id, poster);
    assert.equal(retained.status, "removed");
    assert.equal(retained.caption_content, "Edited after the report");
    await q("select admin_resolve_caption_report($1,$2,'remove')", [admin, second]);
    assert.equal((await q("select count(*)::int as n from admin_media_events where caption_id=$1 and action='delete'", [caption])).rows[0].n, 1);
    await q("select admin_set_member_ban($1,$2,true)", [admin, reporter]);
    await assert.rejects(submit(reporter, caption), /ACCOUNT_BANNED/);
    await q("select admin_set_member_ban($1,$2,false)", [admin, reporter]);
    for (let i = 0; i < 10; i++) {
      const sample = (await q("insert into captions(image_id,content,is_listed) values($1,$2,true) returning id", [photo, `Sample ${i}`])).rows[0].id;
      if (i === 9) await assert.rejects(submit(reporter, sample), /REPORT_LIMIT/);
      else {
        const reportId = await submit(reporter, sample);
        if (i === 0) {
          await q("select admin_resolve_caption_report($1,$2,'remove')", [admin, reportId]);
          assert.equal((await q("select count(*)::int as n from captions where id=$1", [sample])).rows[0].n, 0);
        }
      }
    }
  } finally {
    await db.close();
  }
});
