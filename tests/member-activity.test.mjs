import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("batched member statistics match independent counts and preserve privacy", async () => {
  const db = new PGlite();
  const q = (sql, args = []) => db.query(sql, args);
  const [admin, reporter, poster, secondReporter] = [1,2,3,4].map(n => `00000000-0000-4000-9000-00000000000${n}`);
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
    for (const [index, id] of [admin, reporter, poster, secondReporter].entries()) {
      await q("insert into auth.users values($1,$2)", [id, `report-test-${index}@example.com`]);
    }
    await db.exec("update profiles set first_name='Sample',last_name='Person'");
    await q("update profiles set is_superadmin=true where id=$1", [admin]);
    await role("service_role");
    const generation = (await q("select reserve_generation($1,'city','','test','system','describe') as id", [poster])).rows[0].id;
    const photo = (await q("insert into images(url,description,owner_id) values('/photos/pizza.webp','Pizza',$1) returning id", [poster])).rows[0].id;
    await q("update generations set image_id=$2,image_description='Pizza',caption_prompt='Write a caption' where id=$1", [generation, photo]);
    await q("select save_generated_draft($1,'A test caption')", [generation]);
    const caption = (await q("select manage_generated_draft($1,$2,'A test caption',true) as id", [poster, generation])).rows[0].id;
    const seeded = (await q("select id from captions where id<>$1 order by id limit 2", [caption])).rows;
    const monday = "date_trunc('week',now() at time zone 'America/New_York')::date";
    await q(`insert into weekly_challenges(week_start,image_id) values((${monday}),$1),((${monday})-7,$1) on conflict do nothing`, [photo]);
    await q(`insert into weekly_challenge_entries(caption_id,week_start,user_id) values($1,(${monday}),$3),($2,(${monday})-7,$3)`, [caption, seeded[0].id, poster]);
    await q("insert into caption_votes(caption_id,user_id,value) values($1,$2,1),($1,$3,1),($1,$4,-1)", [caption, poster, reporter, secondReporter]);
    await q(`update caption_votes set created_at=((${monday})::timestamp at time zone 'America/New_York')-interval '1 second' where user_id=$1`, [secondReporter]);
    await q("insert into caption_matchup_votes(user_id,caption_a,caption_b,winner_id) values($1,$2,$3,$2)", [poster, seeded[0].id, seeded[1].id]);
    const stats = async ids => (await q("select * from member_activity_stats($1::uuid[]) order by user_id", [ids])).rows;
    const expected = async id => (await q(`select
      (select count(*) from weekly_challenge_entries where user_id=$1) entries_count,
      (select count(*) from caption_votes where user_id=$1) ratings_count,
      (select count(*) from caption_matchup_votes where user_id=$1) picks_count,
      (select count(*) from weekly_challenge_entries where user_id=$1 and week_start=(${monday})) weekly_entries,
      (select count(*) from caption_votes where user_id=$1 and created_at>=((${monday})::timestamp at time zone 'America/New_York') and created_at<(((${monday})+7)::timestamp at time zone 'America/New_York')) weekly_ratings,
      (select count(*) from caption_matchup_votes where user_id=$1 and updated_at>=((${monday})::timestamp at time zone 'America/New_York') and updated_at<(((${monday})+7)::timestamp at time zone 'America/New_York')) weekly_picks,
      (select count(*) from captions c join generations g on g.id=c.generation_id join images i on i.id=c.image_id where g.user_id=$1 and c.is_listed and i.is_published) published_captions,
      (select count(*) from caption_votes v join captions c on c.id=v.caption_id join generations g on g.id=c.generation_id join images i on i.id=c.image_id where g.user_id=$1 and v.user_id<>$1 and v.value=1 and c.is_listed and i.is_published) received_likes`, [id])).rows[0];
    for (const row of await stats([poster, reporter, secondReporter, admin, poster])) {
      const { user_id, is_banned, ...counts } = row;
      assert.equal(is_banned, false);
      assert.deepEqual(counts, await expected(user_id));
    }
    let row = (await stats([poster]))[0];
    assert.equal(Number(row.entries_count), 2);
    assert.equal(Number(row.weekly_entries), 1);
    assert.equal(Number(row.published_captions), 1);
    assert.equal(Number(row.received_likes), 1); // Self-like excluded.
    assert.equal(Number((await stats([secondReporter]))[0].weekly_ratings), 0);
    await q("update captions set is_listed=false where id=$1", [caption]);
    row = (await stats([poster]))[0];
    assert.equal(Number(row.published_captions), 0);
    assert.equal(Number(row.received_likes), 0);
    await q("update captions set is_listed=true where id=$1", [caption]);
    await q("update images set is_published=false where id=$1", [photo]);
    assert.equal(Number((await stats([poster]))[0].received_likes), 0);
    await q("select admin_set_member_ban($1,$2,true)", [admin, poster]);
    row = (await stats([poster]))[0];
    assert.equal(row.is_banned, true);
    assert.equal(Number(row.entries_count), 2);
    await q("select admin_set_member_ban($1,$2,false)", [admin, poster]);
    assert.equal((await stats([poster]))[0].is_banned, false);
    assert.deepEqual(await stats([]), []);
    assert.deepEqual(await stats(['ffffffff-ffff-4fff-9fff-ffffffffffff']), []);
    await assert.rejects(stats(Array(101).fill(poster)), /BATCH_TOO_LARGE/);
    for (const browserRole of ['anon','authenticated']) {
      await role(browserRole, reporter);
      await assert.rejects(stats([poster]), /permission denied/);
    }
    await role('service_role');
    assert.equal((await q("select count(*)::int n from pg_indexes where indexname='caption_reports_live_caption_idx'")).rows[0].n, 1);
  } finally {
    await db.close();
  }
});
