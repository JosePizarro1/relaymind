export type Person = { id: string; name: string };
export type Ticket = {
  key: string;
  summary: string;
  effort?: number;
  highPriority?: boolean;
  blocks?: boolean;
  owner: Person | null;
  area: string;
};
export type Plan = {
  backup: Person;
  answers: string[];
  approved: boolean;
  proof: string;
  verified: boolean;
  documentation?: "covered" | "missing" | "unknown";
};
export type Plans = Record<string, Plan>;
export const questions = [
  "What triggers this process and which inputs are required?",
  "How do you run it and confirm a successful result?",
  "What is the most likely failure? How do you recover or escalate?",
];
export function projectKey(value: unknown) {
  if (typeof value !== "string" || !/^[A-Z][A-Z0-9_]{1,29}$/.test(value))
    throw Error("Use a Jira project key such as OPS.");
  return value;
}
export function group(tickets: Ticket[]) {
  const map = new Map<string, Ticket[]>();
  for (const t of tickets) map.set(t.area, [...(map.get(t.area) || []), t]);
  return Array.from(map, ([area, items]) => {
    const owners = new Map<string, { person: Person; count: number }>();
    for (const t of items)
      if (t.owner)
        owners.set(t.owner.id, {
          person: t.owner,
          count: 1 + (owners.get(t.owner.id)?.count || 0),
        });
    const ranked = [...owners.values()].sort(
      (a, b) => b.count - a.count || a.person.id.localeCompare(b.person.id),
    );
    const assigned = ranked.reduce((n, r) => n + r.count, 0);
    return {
      area,
      items,
      ranked,
      assigned,
      lead: ranked[0]?.person,
      share: assigned ? ranked[0].count / assigned : 0,
      id: encodeURIComponent(area) + "/" + (ranked[0]?.person.id || "none"),
    };
  }).sort((a, b) => b.share - a.share || b.assigned - a.assigned);
}
export type Area = ReturnType<typeof group>[number];
export const guideHeadings = [
  "When to start and what you need",
  "Procedure and success check",
  "Recovery and escalation",
];
export function guideText(area: string, plan: Plan) {
  if (!plan.approved || !validDraft(plan))
    throw Error("Approve the guide before exporting.");
  return [
    area + " · Operating guide",
    ...guideHeadings.map((name, i) => name + "\n" + plan.answers[i]),
  ].join("\n\n");
}
export type Interview = {
  guide?: string[];
  issue: string;
  answers: string[];
  savedAt: string;
};
export function validDraft(p: Pick<Plan, "answers">) {
  return (
    p.answers.length === 3 &&
    p.answers.every(
      (a) => typeof a === "string" && a.trim().length >= 12 && a.length <= 1400,
    )
  );
}
export function confirmed(a: Area, p?: Plan) {
  return !!(
    a.lead &&
    p?.backup?.id &&
    p.backup.id !== a.lead.id &&
    p.approved &&
    validDraft(p) &&
    p.verified &&
    hasRunEvidence(p.proof)
  );
}
export function breakdown(a: Area, p?: Plan) {
  if (!a.assigned) return [];
  const practiced = confirmed(a, p);
  const assigned = a.items.filter((t) => t.owner);
  function fraction(get: (t: Ticket) => boolean | undefined) {
    const seen = assigned.map(get).filter((v) => v !== undefined);
    return seen.length ? seen.filter(Boolean).length / seen.length : null;
  }
  function factor(label: string, weight: number, ratio: number | null) {
    return {
      label,
      weight,
      value: ratio === null ? null : Math.round(weight * ratio),
    };
  }
  return [
    factor("Top assignment share", 25, a.share),
    factor(
      "Sole assignee without practiced cover",
      20,
      Number(a.ranked.length === 1 && !practiced),
    ),
    factor(
      "Effort · 8h or more logged",
      15,
      fraction((t) => (t.effort === undefined ? undefined : t.effort >= 28800)),
    ),
    factor(
      "Guide gap · manual review",
      15,
      p?.documentation === "missing"
        ? 1
        : p?.documentation === "covered"
          ? 0
          : null,
    ),
    factor(
      "Blocks other work",
      10,
      fraction((t) => t.blocks),
    ),
    factor(
      "High priority work",
      10,
      fraction((t) => t.highPriority),
    ),
    factor("No witnessed backup", 5, Number(!practiced)),
  ];
}
export function risk(a: Area, p?: Plan) {
  if (a.assigned < 5) return null;
  const points = breakdown(a, p).reduce((n, f) => n + (f.value ?? 0), 0);
  return Math.min(a.assigned < 10 ? 74 : 100, points);
}
export function level(n: number | null) {
  return n === null
    ? "Unknown"
    : n >= 75
      ? "Critical"
      : n >= 50
        ? "Watch"
        : "Lower";
}
export function impact(a: Area, id: string | string[], p?: Plan) {
  const away = new Set(Array.isArray(id) ? id : [id]);
  const owned = a.ranked.reduce(
    (sum, r) => sum + (away.has(r.person.id) ? r.count : 0),
    0,
  );
  const available = new Map(
    a.ranked
      .filter((r) => !away.has(r.person.id))
      .map((r) => [r.person.id, r.person.name]),
  );
  if (confirmed(a, p) && !away.has(p!.backup.id))
    available.set(p!.backup.id, p!.backup.name);
  return {
    owned,
    alternatives: [...available.values()],
    exposed: owned > 0 && !available.size,
  };
}
export function documentText(a: Area, p: Plan) {
  return [
    "# " + a.area + " · Handover",
    "Lead by ticket count: " + a.lead?.name,
    "Backup: " + p.backup.name,
    ...questions.map((q, i) => "## " + q + "\n\n" + p.answers[i]),
    "## Drill record\n\n" +
      (confirmed(a, p) ? p.proof : "Pending verification"),
    "## Evidence\n\n" +
      a.items.map((t) => "- " + t.key + " — " + t.summary).join("\n"),
  ].join("\n\n");
}
export function guidePage(spaceId: string, a: Area, p: Plan) {
  if (!/^\d{1,20}$/.test(spaceId) || !p?.approved || !validDraft(p))
    throw Error("Reviewed guide and numeric space ID required.");
  return buildPage(
    spaceId,
    "current",
    ("RelayMind · " + a.area + " · " + a.items[0].key).slice(0, 220),
    p.answers,
  );
}
export function draftPage(spaceId: string, record: Interview) {
  if (
    typeof spaceId !== "string" ||
    !/^\d{1,20}$/.test(spaceId) ||
    !record.guide ||
    !validDraft({ answers: record.guide })
  )
    throw Error("A guide and numeric space ID are required.");
  return buildPage(
    spaceId,
    "draft",
    "RelayMind · Draft · " + record.issue,
    record.guide,
  );
}
function buildPage(
  spaceId: string,
  status: "draft" | "current",
  title: string,
  answers: string[],
) {
  const escape = (s: string) =>
    s
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll("\n", "<br/>");
  return {
    spaceId,
    status,
    title,
    body: {
      representation: "storage",
      value: guideHeadings
        .map((q, i) => "<h2>" + q + "</h2><p>" + escape(answers[i]) + "</p>")
        .join(""),
    },
  };
}

export function hasRunEvidence(proof: string) {
  return (
    proof
      .split("\n")
      .filter((line) => !line.trim().startsWith("Rehearsal:"))
      .join(" ")
      .trim().length >= 12
  );
}
