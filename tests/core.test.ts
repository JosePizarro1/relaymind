import { test } from "node:test";
import assert from "node:assert/strict";
import {
  group,
  level,
  impact,
  confirmed,
  risk,
  projectKey,
  validDraft,
  documentText,
} from "../src/model";
import { sample, example } from "./fixtures";
const areas = group(sample),
  a = areas[0];
const plan = {
  answers: example,
  backup: areas[1].lead!,
  approved: true,
  proof: "OPS-101 reconciled",
  verified: true,
};
test("Reject expressions instead of project keys", () => {
  for (const value of ["A OR key=Z", "abc", "!", 'OPS"', "1OPS", null])
    assert.throws(() => projectKey(value));
  assert.equal(projectKey("OPS"), "OPS");
});
test("known sample", () => {
  assert.equal(areas.length, 6);
  assert.equal(a.area, "Payment recovery");
  assert.equal(risk(a), 50);
});
test("unassigned tickets yield unknown", () =>
  assert.equal(
    level(risk(group([{ ...sample[0], owner: null }])[0])),
    "Unknown",
  ));
test("exposure changes only with a recorded drill", () => {
  assert.ok(impact(a, a.lead!.id).exposed);
  assert.ok(!impact(a, a.lead!.id, plan).exposed);
  assert.equal(risk(a, plan), 25);
});
test("a draft or missing evidence cannot reduce risk", () => {
  for (const p of [
    { ...plan, approved: false },
    { ...plan, proof: "" },
    { ...plan, answers: [] },
    { ...plan, verified: false },
    { ...plan, backup: a.lead! },
  ])
    assert.equal(risk(a, p), 50);
});
test("handover export includes evidence", () => {
  assert.ok(validDraft(plan) && confirmed(a, plan));
  assert.match(documentText(a, plan), /OPS-311/);
});
test("ties stable and coverage calculation bounded", () => {
  for (const x of areas) {
    assert.equal(group([...x.items].reverse())[0].lead?.id, x.lead?.id);
    assert.ok(risk(x)! <= 100 && risk(x, plan)! >= 0);
  }
});
test("unrelated absence never creates exposure", () =>
  assert.equal(impact(a, "unknown").exposed, false));
import { guidePage } from "../src/model";
test("reject unpublished notes and invalid space IDs", () => {
  assert.throws(() => guidePage("123", a, { ...plan, approved: false }));
  assert.throws(() => guidePage("123/a", a, plan));
});
test("escape markup, omit private proof and ticket summaries", () => {
  const out = guidePage("123", a, {
    ...plan,
    answers: ["<script>alert(1)</script>", ...example.slice(1)],
  });
  assert.match(out.body.value, /&lt;script&gt;/);
  assert.ok(
    !JSON.stringify(out).includes(plan.proof) &&
      !JSON.stringify(out).includes(a.items[0].summary),
  );
});
import { breakdown } from "../src/model";
test("missing factors stay unknown and a drill offsets exposure", () => {
  assert.deepEqual(
    breakdown(a, plan).map((x) => x.value),
    [25, 0, null, null, null, null, 0],
  );
  assert.deepEqual(breakdown(group([{ ...sample[0], owner: null }])[0]), []);
});
test("simultaneous absence of owner and trained backup reopens the gap", () => {
  const lead = a.lead!.id;
  assert.equal(impact(a, [lead, plan.backup.id], plan).exposed, true);
  assert.equal(impact(a, [lead, lead], plan).owned, a.assigned);
  assert.equal(impact(a, [lead], plan).exposed, false);
});
test("a rehearsal alone never counts as evidence of a completed run", () => {
  assert.equal(risk(a, { ...plan, proof: "Rehearsal: 3/3 demonstrated." }), 50);
});

test("two assignments cannot trigger a false emergency", () => {
  for (const n of [2, 4, 5, 9, 10]) {
    const [area] = group(
      Array.from({ length: n }, (_, i) => ({
        ...sample[0],
        key: "OPS-" + i,
        effort: 28800,
        highPriority: true,
        blocks: true,
      })),
    );
    const gap = { ...plan, verified: false, documentation: "missing" as const };
    assert.equal(risk(area, gap), n < 5 ? null : n < 10 ? 74 : 100);
    if (n === 10) {
      assert.equal(risk(area, { ...gap, documentation: "covered" }), 85);
      assert.equal(risk(area, { ...plan, documentation: "covered" }), 60);
    }
  }
});
import { guideText } from "../src/model";
test("guide-only export requires review and omits ticket list, partner and evidence", () => {
  assert.throws(() => guideText(a.area, { ...plan, approved: false }));
  const guide = guideText(a.area, plan);
  for (const value of [a.area, ...plan.answers])
    assert.ok(guide.includes(value));
  for (const value of [
    plan.backup.name,
    plan.proof,
    a.items[0].key,
    a.items[0].summary,
  ])
    assert.ok(!guide.includes(value));
});
