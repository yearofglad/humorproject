import { test } from "node:test";
import assert from "node:assert/strict";
import { memberRank } from "../lib/member-rank.ts";

test("member ranks include old activity, advance at boundaries, and cap repeatable voting rewards", () => {
  assert.equal(memberRank(0, 0, 0).tier.name, "Pebble");
  assert.equal(memberRank(1, 20, 0).tier.name, "Slate");
  assert.equal(memberRank(0, 100, 25).tier.name, "Quartz");
  assert.equal(memberRank(2, 100, 100).tier.name, "Amethyst");
  assert.equal(memberRank(14, 100, 100).tier.name, "Sapphire");
  assert.equal(memberRank(24, 100, 100).tier.name, "Diamond");
  assert.equal(memberRank(24, 100, 100).next, undefined);
  assert.equal(memberRank(0, 1000, 1000).score, 300);
  assert.equal(memberRank(0, 49, 0).next.name, "Slate");
});
