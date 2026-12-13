import type { Ticket } from "../src/model";
const people = [
  "Maya Chen",
  "Leo Patel",
  "Ana Silva",
  "Sam Reed",
  "Nora Bell",
  "Omar Diaz",
].map((name, i) => ({ name, id: String(i) }));
const rows: [string, number[], string[]][] = [
  [
    "Payment recovery",
    [0, 0, 0, 0, 0, 0],
    [
      "Replay failed settlements",
      "Resolve duplicate charge",
      "Reconcile timeout queue",
    ],
  ],
  [
    "Release rollback",
    [1, 1, 1, 1],
    ["Restore previous build", "Review rollback checklist"],
  ],
  [
    "Vendor onboarding",
    [0, 0, 0, 0, 2],
    ["Verify supplier profile", "Check onboarding status"],
  ],
  [
    "Data exports",
    [3, 3, 3, 4, 4],
    ["Generate monthly report", "Rebuild export schema"],
  ],
  [
    "Access reviews",
    [2, 2, 1, 5, 3, 4],
    ["Validate group access", "Audit inactive accounts"],
  ],
  [
    "Order routing",
    [5, 5, 4, 4, 2],
    ["Reroute delayed orders", "Review dispatch backlog"],
  ],
];
let n = 310;
export const sample: Ticket[] = rows.flatMap(([area, ids, titles]) =>
  ids.map((id, i) => ({
    area,
    owner: people[id],
    key: "OPS-" + ++n,
    summary: titles[i % titles.length] + " · batch " + (i + 1),
  })),
);
export const example = [
  "Start when a settlement is marked failed. Collect the transaction ID and the last gateway response.",
  "Match the ID against the ledger. Replay only unsettled entries once and reconcile the settlement total.",
  "If the status is ambiguous, pause the replay. Escalate to the payments lead with the reconciliation report.",
];
