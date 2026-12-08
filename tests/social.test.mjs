import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {safeAuthDestination} from '../lib/auth-destination.ts';
import {weekWindow,samePhotoPairs} from '../lib/social-utils.ts';

test('social sign-in returns to the chosen feature',()=>{
 for(const path of ['/weekly','/matchups?pair=2','/twins'])assert.equal(safeAuthDestination(path),path);
});
test('weekly eligibility uses New York Mondays and handles DST boundaries',()=>{
 const current=weekWindow(undefined,new Date('2026-12-08T15:00:00Z'));
 assert.equal(current.key,'2026-12-07');assert.equal(current.start,'2026-12-07T05:00:00.000Z');assert.equal(current.end,'2026-12-14T05:00:00.000Z');
 assert.equal(weekWindow(undefined,new Date('2026-12-07T04:59:00Z')).key,'2026-11-30');
 const dst=weekWindow('2026-03-02',new Date('2026-03-10T12:00:00Z'));
 assert.equal(dst.start,'2026-03-02T05:00:00.000Z');assert.equal(dst.end,'2026-03-09T04:00:00.000Z');
 assert.equal(weekWindow('garbage',new Date('2026-12-08T15:00:00Z')).key,current.key);
});
test('matchups pair only captions on the same image and canonicalize each pair',()=>{
 const pairs=samePhotoPairs([{id:'c',image_id:'1'},{id:'a',image_id:'1'},{id:'b',image_id:'1'},{id:'d',image_id:'2'}]);
 assert.equal(pairs.length,3);assert.ok(pairs.every(([a,b])=>a.id<b.id&&a.image_id===b.image_id));assert.equal(new Set(pairs.map(p=>p.map(c=>c.id).join(':'))).size,3);
});
test('social data is service-only, picks cannot duplicate, and twins ignore private captions',async()=>{
 const db=new PGlite();
 const user='00000000-0000-4000-8000-000000000001',twin='00000000-0000-4000-8000-000000000002',other='00000000-0000-4000-8000-000000000003';
 const ids=[11,12,13,14].map(n=>`00000000-0000-4000-8000-0000000000${n}`);
 try{
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
 create table profiles(id uuid primary key); create table images(id int primary key,is_published boolean);
 create table captions(id uuid primary key,image_id int references images(id),is_listed boolean);
 create table caption_votes(user_id uuid,caption_id uuid,value smallint,created_at timestamptz default now());
 grant select on captions,images,caption_votes to service_role;`);
 await db.exec(await readFile(new URL('../supabase/migrations/20261208094757_social_discovery.sql',import.meta.url),'utf8'));
 for(const id of [user,twin,other])await db.query('insert into profiles values($1)',[id]);
 await db.exec('insert into images values(1,true),(2,false)');
 for(let i=0;i<ids.length;i++)await db.query('insert into captions values($1,$2,true)',[ids[i],i===3?2:1]);
 for(const id of ids){for(const actor of [user,twin,other])await db.query('insert into caption_votes(user_id,caption_id,value)values($1,$2,$3)',[actor,id,actor===other?-1:1]);}
 await db.exec('set role anon');
 await assert.rejects(db.query('select * from caption_matchup_votes'),/permission denied/);
 await assert.rejects(db.query('select * from social_taste_twins($1)',[user]),/permission denied/);
 await db.exec('reset role;set role authenticated');
 await assert.rejects(db.query('select * from social_taste_twins($1)',[user]),/permission denied/);
 await assert.rejects(db.query('insert into caption_matchup_votes(user_id,caption_a,caption_b,winner_id)values($1,$2,$3,$2)',[user,ids[0],ids[1]]),/permission denied/);
 await db.exec('reset role;set role service_role');
 assert.deepEqual((await db.query('select * from social_taste_twins($1)',[user])).rows,[{user_id:twin,agreed:3,shared:3}]);
 await db.query('insert into caption_matchup_votes(user_id,caption_a,caption_b,winner_id) values($1,$2,$3,$2)',[user,ids[0],ids[1]]);
 await db.query('insert into caption_matchup_votes(user_id,caption_a,caption_b,winner_id) values($1,$2,$3,$3) on conflict(user_id,caption_a,caption_b) do update set winner_id=excluded.winner_id',[user,ids[0],ids[1]]);
 assert.equal((await db.query('select winner_id from caption_matchup_votes')).rows[0].winner_id,ids[1]);
 await assert.rejects(db.query('insert into caption_matchup_votes(user_id,caption_a,caption_b,winner_id) values($1,$2,$3,$4)',[twin,ids[0],ids[1],ids[2]]),/check constraint/);
 await assert.rejects(db.query('insert into caption_matchup_votes(user_id,caption_a,caption_b,winner_id) values($1,$3,$2,$2)',[twin,ids[0],ids[1]]),/check constraint/);
 }finally{await db.close();}
});
