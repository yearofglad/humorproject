import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const source = await readFile(new URL("../lib/demo.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(
  source.replace('"./member-rank"', JSON.stringify(new URL("../lib/member-rank.ts", import.meta.url).href)),
  { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } },
).outputText;
const { DEMO_USERS, initialDemo, demoRank, demoRate, demoStandings, demoTwins } =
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
