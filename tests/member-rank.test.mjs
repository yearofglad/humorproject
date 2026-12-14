import { test } from "node:test";
import assert from "node:assert/strict";
import { memberRank } from "../lib/member-rank.ts";

test("member ranks include old activity, advance at boundaries, and cap repeatable voting rewards", () => {
  assert.equal(memberRank(0, 0, 0).tier.name, "Silver");
  assert.equal(memberRank(1, 20, 0).tier.name, "Gold");
  assert.equal(memberRank(0, 100, 25).tier.name, "Ruby");
  assert.equal(memberRank(2, 100, 100).tier.name, "Sapphire");
  assert.equal(memberRank(14, 100, 100).tier.name, "Pearl");
  assert.equal(memberRank(24, 100, 100).tier.name, "Diamond");
  assert.equal(memberRank(24, 100, 100).next, undefined);
  assert.equal(memberRank(0, 1000, 1000).score, 300);
  assert.equal(memberRank(0, 49, 0).next.name, "Gold");
});

test("banning changes the badge without changing earned points and unban restores the tier", () => {
  const earned = memberRank(24, 100, 100);
  const banned = memberRank(24, 100, 100, true);
  assert.equal(banned.tier.name, "Banned");
  assert.equal(banned.tier.color, "#ff1838");
  assert.equal(banned.score, earned.score);
  assert.equal(banned.next, undefined);
  assert.deepEqual(memberRank(24, 100, 100, false), earned);
});
