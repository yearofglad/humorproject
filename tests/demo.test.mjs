import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const source = await readFile(new URL("../lib/demo.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(
  source.replace('"./member-rank"', JSON.stringify(new URL("../lib/member-rank.ts", import.meta.url).href)).replace('"./report-reasons"', JSON.stringify(new URL("../lib/report-reasons.ts", import.meta.url).href)),
  { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } },
).outputText;
const { DEMO_USERS, initialDemo, demoRank, demoRate, demoLikes, demoStandings, demoTwins, showcaseDemo, demoReport } =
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
  assert.equal(state.captions.length, 25);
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
