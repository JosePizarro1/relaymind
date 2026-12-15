import { test } from "node:test";
import assert from "node:assert/strict";
import { coverage } from "../src/coverage";
import { group } from "../src/model";
import { sample, example } from "./fixtures";

const areas = group(sample);
const first = areas[0];
const plan = {
  backup: areas[1].lead!,
  approved: true,
  verified: true,
  answers: example,
  proof: "OPS-101 reconciled",
};
test("the map ranks a gap ahead of an untested candidate", () => {
  const rows = coverage(areas, {}, ["0"]);
  assert.deepEqual(
    rows.map((r) => [r.state, r.owned, r.candidate?.id]),
    [
      ["gap", 6, undefined],
      ["review", 4, "2"],
    ],
  );
});
test("a practiced backup cannot cover a joint absence", () => {
  const plans = { [first.id]: plan };
  assert.equal(coverage([first], plans, ["0"])[0].state, "ready");
  const joint = coverage([first], plans, ["0", "1"])[0];
  assert.equal(joint.state, "gap");
  assert.equal(joint.candidate, undefined);
});
test("a draft is not cover and absent co-assignees are excluded", () => {
  const rows = coverage(areas, { [first.id]: { ...plan, approved: false } }, [
    "0",
    "2",
  ]);
  assert.equal(rows[0].state, "gap");
  assert.equal(
    rows.find((r) => r.area.area === "Vendor onboarding")?.state,
    "gap",
  );
  assert.ok(
    rows.every((r) => r.others.every((o) => !["0", "2"].includes(o.person.id))),
  );
});
