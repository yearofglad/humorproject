import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const source = await readFile(new URL("../lib/demo.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(
  source.replace('"./member-rank"', JSON.stringify(new URL("../lib/member-rank.ts", import.meta.url).href)).replace('"./report-reasons"', JSON.stringify(new URL("../lib/report-reasons.ts", import.meta.url).href)),
  { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } },
).outputText;
const { DEMO_USERS, initialDemo, demoRank, demoRate, demoLikes, demoStandings, demoTwins, showcaseDemo, demoReport, demoPairs, demoPick, demoPublish, demoGoals, demoTopic } =
  await import("data:text/javascript;base64," + Buffer.from(compiled).toString("base64"));

test("sample users cover all ranks and Sam advances on one distinct rating", () => {
  const state = initialDemo();
  assert.deepEqual(DEMO_USERS.map(user => demoRank(state, user.id).tier.name), ["Silver", "Gold", "Ruby", "Sapphire", "Pearl", "Diamond"]);
  assert.equal(demoRank(state, "sam").score, 49);
  const voted = demoRate(state, "sam", "c4", 1);
  assert.equal(demoRank(voted, "sam").tier.name, "Gold");
  assert.equal(demoRank(demoRate(voted, "sam", "c4", -1), "sam").score, 50);
  assert.equal(demoRank(demoRate(voted, "sam", "c4", 1), "sam").score, 50);
  assert.equal(demoRate(state, "sam", "c9", 1), state);
  assert.equal(demoRate(state, "sam", "missing", 1), state);
});
test("demo challenge ordering, taste matches, and reset use sample votes", () => {
  const state = initialDemo();
  const standings = demoStandings(state);
  assert.equal(standings.length, 5);
  assert.ok(standings.every(caption => caption.photo === "pizza"));
  assert.ok(demoTwins(state, "sam").length > 0);
  const voted = demoRate(state, "sam", standings[0].id, 1);
  assert.equal(voted.votes.length, state.votes.length + 1);
  assert.deepEqual(initialDemo(), state);
  assert.deepEqual(JSON.parse(JSON.stringify(voted)), voted);
});


test("populated demo supplies captions, distinct standings, saved likes and taste twins", () => {
  const state = showcaseDemo();
  assert.equal(state.captions.length, 29);
  const standings = demoStandings(state);
  assert.deepEqual(standings.map(c => demoLikes(state,c.id)), [5,4,3,2,1,0]);
  assert.equal(standings[3].userId,"sam");
  assert.equal(demoRank(state,"sam").tier.name,"Gold");
  assert.ok(state.votes.filter(v=>v.userId==="sam"&&v.value===1).length >= 5);
  const matches = demoTwins(state,"sam");
  assert.ok(matches.some(t=>t.user.id==="leo"));
  assert.ok(matches.some(t=>t.user.id==="jules"));
  assert.ok(state.captions.every(c=>["dorm","pizza","subway","butler","central-park"].includes(c.photo)));
  assert.equal(new Set(state.votes.map(v=>v.userId+":"+v.captionId)).size,state.votes.length);
});
test("sample reports validate reasons and details, deduplicate, and stay in resettable state", () => {
  const state=showcaseDemo();
  assert.ok(demoReport(state,"sam","c4","unknown","").error);
  assert.ok(demoReport(state,"sam","c4","other","  ").error);
  assert.ok(demoReport(state,"sam","missing","spam","").error);
  assert.ok(demoReport(state,"sam","c4","privacy","a".repeat(1001)).error);
  const reported=demoReport(state,"sam","c4","other"," Sample explanation ").state;
  assert.equal(reported.reports.length,1);
  assert.equal(reported.reports[0].details,"Sample explanation");
  assert.equal(state.reports.length,0);
  assert.equal(demoReport(reported,"sam","c4","spam","").state,reported);
  assert.equal(showcaseDemo().reports.length,0);
});


test("challenge archives and closed weeks reject votes while ordinary captions still work", () => {
  const state=showcaseDemo();
  assert.deepEqual(demoStandings(state,"previous").map(c=>demoLikes(state,c.id)),[3,2,1]);
  assert.equal(demoRate(state,"sam","past-1",1),state);
  const closed={...state,closed:true};
  assert.equal(demoRate(closed,"sam","c4",-1),closed);
  assert.notEqual(demoRate(closed,"sam","c12",1),closed);
  assert.equal(demoRate(state,"sam","human-1",1),state);
  assert.deepEqual(new Set(state.captions.map(demoTopic)),new Set(["city","campus","dorm"]));
});
test("same-photo picks are unique, changeable, validated and award points once", () => {
  const state=initialDemo();const pairs=demoPairs(state);
  assert.ok(pairs.length>3);
  assert.ok(pairs.every(([a,b])=>a.id!==b.id&&a.photo===b.photo&&!a.human&&!b.human));
  const pair=pairs.find(([a,b])=>!(a.id==="c4"&&b.id==="c5"));
  const picked=demoPick(state,"sam",pair,pair[0].id);
  assert.equal(demoRank(picked,"sam").score,demoRank(state,"sam").score+2);
  const changed=demoPick(picked,"sam",pair,pair[1].id);
  assert.equal(demoRank(changed,"sam").score,demoRank(picked,"sam").score);
  assert.equal(demoPick(state,"sam",pair,"missing"),state);
  assert.equal(demoPick(state,"sam",[pair[0],pair[0]],pair[0].id),state);
  assert.equal(demoPick(state,"sam",[pair[0],{...pair[1],id:"missing"}],pair[0].id),state);
});
test("private drafts publish edited text once, preserve prompts and enforce ownership and entry limit", () => {
  const draft={id:"draft1",userId:"sam",text:"Original",saved:"Original",photo:"dorm",topic:"dorm",context:"Laundry day",challenge:false};
  const state={...initialDemo(),drafts:[draft]};
  assert.ok(demoPublish(state,"jules",draft).error);
  assert.ok(demoPublish(state,"sam",{...draft,text:" "}).error);
  assert.ok(demoPublish(state,"sam",{...draft,text:"a".repeat(241)}).error);
  const published=demoPublish(state,"sam",{...draft,text:"  Edited caption  "});
  assert.equal(published.state.captions.at(-1).text,"Edited caption");
  assert.match(published.state.captions.at(-1).prompt,/Laundry day/);
  assert.equal(published.state.drafts[0].publishedId,published.id);
  assert.equal(demoPublish(published.state,"sam",draft).state,published.state);
  const challenge={...draft,id:"entrydraft",challenge:true};
  const ready={...state,drafts:[challenge]};
  const entered=demoPublish(ready,"sam",challenge);
  assert.equal(demoRank(entered.state,"sam").score,demoRank(ready,"sam").score+30);
  const second={...challenge,id:"another"};
  assert.ok(demoPublish({...entered.state,drafts:[...entered.state.drafts,second]},"sam",second).error);
  assert.ok(demoPublish({...ready,closed:true},"sam",challenge).error);
});
test("bans block every sample mutation and unbanning restores the earned rank", () => {
  const original=showcaseDemo();const state={...original,banned:["sam"]};
  assert.equal(demoRank(state,"sam").tier.name,"Banned");
  assert.equal(demoRate(state,"sam","c12",1),state);
  const pair=demoPairs(state)[0];assert.equal(demoPick(state,"sam",pair,pair[0].id),state);
  assert.ok(demoReport(state,"sam","c12","spam","").error);
  assert.ok(demoPublish(state,"sam",state.drafts[0]).error);
  assert.deepEqual(demoRank({...state,banned:[]},"sam"),demoRank(original,"sam"));
});
test("weekly goals track entries, distinct ratings and distinct matchup pairs", () => {
  let state=initialDemo();assert.deepEqual(demoGoals(state,"sam").map(g=>g.count),[0,3,0]);
  state=demoRate(state,"sam","c4",1);state=demoRate(state,"sam","c5",1);
  for(const pair of demoPairs(state).slice(0,3))state=demoPick(state,"sam",pair,pair[0].id);
  assert.deepEqual(demoGoals(state,"sam").map(g=>g.count),[0,5,3]);
  assert.equal(showcaseDemo().drafts.filter(d=>d.userId==="sam").length,2);
  assert.ok(showcaseDemo().drafts.some(d=>d.publishedId));
});
