import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

test('weekly challenge publishes one shared-photo entry, ranks every entrant and freezes closed voting',async()=>{
 const db=new PGlite();const q=(sql,args=[])=>db.query(sql,args);
 const users=[1,2,3,4,5,6].map(n=>`00000000-0000-4000-9000-00000000000${n}`);
 async function role(name,id=''){await db.exec('reset role');await q("select set_config('request.jwt.claim.sub',$1,false)",[id]);await db.exec(`set role ${name}`);}
 try{
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create role supabase_auth_admin;
  create schema auth;create schema storage;grant usage on schema auth,storage to anon,authenticated,service_role;grant usage on schema public to supabase_auth_admin;
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
  create function storage.foldername(text) returns text[] language sql immutable as $$ select string_to_array($1,'/') $$;
  create table auth.users(id uuid primary key,email text);
  create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
  create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);alter table storage.objects enable row level security;
  grant select,insert,update,delete on storage.objects to anon,authenticated,service_role;`);
  for(const file of(await readdir(new URL('../supabase/migrations/',import.meta.url))).filter(f=>f.endsWith('.sql')).sort())await db.exec(await readFile(new URL('../supabase/migrations/'+file,import.meta.url),'utf8'));
  for(let i=0;i<users.length;i++)await q('insert into auth.users values($1,$2)',[users[i],`challenge${i}@example.com`]);
  await db.exec("update profiles set first_name='Test',last_name='Member'");
  await role('service_role');
  const challenge=(await q('select * from ensure_weekly_challenge()')).rows[0];
  assert.equal((await q('select * from ensure_weekly_challenge()')).rows[0].image_id,challenge.image_id);
  const original=(await q('select description,owner_id from images where id=$1',[challenge.image_id])).rows[0];
  async function draft(actor,week=challenge.week_start,image=challenge.image_id){
   const id=(await q("select reserve_generation($1,'city','','test','system','describe') as id",[actor])).rows[0].id;
   await q("update generations set challenge_week=$2,image_id=$3,image_description='Generated description',caption_prompt='Caption prompt' where id=$1",[id,week,image]);
   await q("select save_generated_draft($1,'AI draft')",[id]);return id;
  }
  const captions=[];
  for(let i=0;i<5;i++){
   const id=await draft(users[i]);
   if(i===0)await assert.rejects(q("select manage_generated_draft($1,$2,'Stolen',true)",[users[1],id]),/DRAFT_NOT_FOUND/);
   const caption=(await q("select manage_generated_draft($1,$2,'My challenge caption',true) as id",[users[i],id])).rows[0].id;
   assert.equal((await q("select manage_generated_draft($1,$2,'Retry',true) as id",[users[i],id])).rows[0].id,caption);
   captions.push(caption);
  }
  assert.deepEqual((await q('select description,owner_id from images where id=$1',[challenge.image_id])).rows[0],original,'Shared image is never overwritten or reassigned');
  assert.equal((await q('select count(distinct image_id)::int as n from captions where id=any($1::uuid[])',[captions])).rows[0].n,1);
  const second=await draft(users[0]);await assert.rejects(q("select manage_generated_draft($1,$2,'Duplicate',true)",[users[0],second]),/CHALLENGE_ALREADY_ENTERED/);
  assert.equal((await q('select status from generations where id=$1',[second])).rows[0].status,'ready');
  const wrongPhoto=(await q('select id from images where is_published and id<>$1 limit 1',[challenge.image_id])).rows[0].id;
  const invalid=(await q("select reserve_generation($1,'city','','test','system','describe') as id",[users[5]])).rows[0].id;
  await q("update generations set challenge_week=$2,image_id=$3,image_description='Wrong photo',caption_prompt='Caption prompt' where id=$1",[invalid,challenge.week_start,wrongPhoto]);
  await assert.rejects(q("select save_generated_draft($1,'Wrong')",[invalid]),/INVALID_IMAGE/);
  await q('select rate_weekly_entry($1,$2,1::smallint)',[users[5],captions[0]]);
  await q('select rate_weekly_entry($1,$2,1::smallint)',[users[5],captions[0]]);
  assert.equal((await q('select count(*)::int as n from weekly_challenge_votes')).rows[0].n,1);
  assert.equal((await q('select value from caption_votes where caption_id=$1 and user_id=$2',[captions[0],users[5]])).rows[0].value,1);
  await assert.rejects(q('select rate_weekly_entry($1,$2,1::smallint)',[users[0],captions[0]]),/OWN_CHALLENGE_ENTRY/);
  await assert.rejects(q('select rate_weekly_entry($1,$2,0::smallint)',[users[5],captions[0]]),/INVALID_VOTE/);
  let ranked=(await q('select * from weekly_challenge_rankings($1)',[challenge.week_start])).rows;
  assert.equal(ranked.length,5);assert.equal(ranked[0].caption_id,captions[0]);assert.equal(Number(ranked[0].likes),1);
  const last=ranked[4];const own=(await q('select * from weekly_challenge_rankings($1) where user_id=$2',[challenge.week_start,last.user_id])).rows[0];
  assert.equal(Number(own.place),5);assert.equal(Number(own.total),5,'Own rank is computed before top-three filtering');
  await q('select rate_weekly_entry($1,$2,(-1)::smallint)',[users[5],captions[0]]);
  assert.equal(Number((await q('select likes from weekly_challenge_rankings($1) where caption_id=$2',[challenge.week_start,captions[0]])).rows[0].likes),0);
  await role('authenticated',users[1]);
  await q('insert into caption_votes(caption_id,user_id,value)values($1,$2,1)',[captions[0],users[1]]);
  for(const table of ['weekly_challenges','weekly_challenge_entries','weekly_challenge_votes'])await assert.rejects(q(`select * from ${table}`),/permission denied/);
  await assert.rejects(q('select rate_weekly_entry($1,$2,1::smallint)',[users[1],captions[0]]),/permission denied/);
  await role('anon');await assert.rejects(q('select * from weekly_challenge_rankings($1)',[challenge.week_start]),/permission denied/);
  await role('service_role');
  assert.equal(Number((await q('select likes from weekly_challenge_rankings($1) where caption_id=$2',[challenge.week_start,captions[0]])).rows[0].likes),0,'Browser-written gallery votes cannot alter challenge rankings');
  const past=(await q('select ($1::date-7)::text as week',[challenge.week_start])).rows[0].week;
  await q('insert into weekly_challenges(week_start,image_id) values($1,$2)',[past,challenge.image_id]);
  const expired=await draft(users[1],past);
  await assert.rejects(q("select manage_generated_draft($1,$2,'Too late',true)",[users[1],expired]),/CHALLENGE_CLOSED/);
  const oldCaption=(await q("insert into captions(image_id,content) values($1,'Previous challenge') returning id",[challenge.image_id])).rows[0].id;
  await q('insert into weekly_challenge_entries(caption_id,week_start,user_id) values($1,$2,$3)',[oldCaption,past,users[0]]);
  await assert.rejects(q('select rate_weekly_entry($1,$2,1::smallint)',[users[1],oldCaption]),/CHALLENGE_CLOSED/);

  await assert.rejects(q("select admin_manage_weekly_challenge($1,'close',$2,null)",[users[0],challenge.week_start]),/FORBIDDEN/);
  await q('update profiles set is_superadmin=true where id=$1',[users[5]]);
  const future=(await q('select ($1::date+7)::text as week',[challenge.week_start])).rows[0].week;
  await q("select admin_manage_weekly_challenge($1,'schedule',$2,$3)",[users[5],future,challenge.image_id]);
  assert.equal((await q('select image_id from weekly_challenges where week_start=$1',[future])).rows[0].image_id,challenge.image_id);
  await assert.rejects(q("select admin_manage_weekly_challenge($1,'schedule',$2,$3)",[users[5],past,challenge.image_id]),/PAST_CHALLENGE/);
  await assert.rejects(q("select admin_manage_weekly_challenge($1,'schedule',$2,$3)",[users[5],challenge.week_start,challenge.image_id]),/PHOTO_LOCKED/);
  await q("select admin_manage_weekly_challenge($1,'close',$2,null)",[users[5],challenge.week_start]);
  assert.ok((await q('select closed_at from weekly_challenges where week_start=$1',[challenge.week_start])).rows[0].closed_at);
  await assert.rejects(q('select rate_weekly_entry($1,$2,1::smallint)',[users[5],captions[0]]),/CHALLENGE_CLOSED/);
  await assert.rejects(q("select manage_generated_draft($1,$2,'Closed by admin',true)",[users[0],second]),/CHALLENGE_CLOSED/);
  const events=(await q("select count(*)::int as n from admin_catalog_events where entity='weekly_challenges'")).rows[0].n;
  await q("select admin_manage_weekly_challenge($1,'close',$2,null)",[users[5],challenge.week_start]);
  assert.equal((await q("select count(*)::int as n from admin_catalog_events where entity='weekly_challenges'")).rows[0].n,events);
 }finally{await db.close();}
});
