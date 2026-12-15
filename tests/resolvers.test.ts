import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { example } from "./fixtures";

async function sandbox(
  paged = false,
  training = false,
  graphDown = false,
  graph?: (q: string, ari: string) => string[],
  extra: any[] = [],
  respond?: (query: string) => any,
) {
  const { outputFiles } = await build({
    entryPoints: ["src/index.ts"],
    write: false,
    bundle: true,
    platform: "node",
    format: "cjs",
    external: ["@forge/*"],
  });
  const db = new Map(),
    actions: Record<string, Function> = {},
    writes: any[] = [];
  let denied = false,
    backgroundEmpty = false,
    checks = 0;
  const mock: any = {
    "@forge/resolver": class {
      define(name: string, fn: Function) {
        actions[name] = fn;
      }
      getDefinitions() {
        return actions;
      }
    },
    "@forge/kvs": {
      WhereConditions: { beginsWith: (v: string) => v },
      kvs: {
        query: () => {
          let prefix = "";
          const list = () =>
            Array.from(db, ([key, value]) => ({ key, value })).filter((x) =>
              x.key.startsWith(prefix),
            );
          return {
            where(_: string, v: string) {
              prefix = v;
              return this;
            },
            limit() {
              return this;
            },
            getOne: () => list()[0],
            getMany: () => ({ results: list() }),
          };
        },
        get: (key: string) => db.get(key),
        set: (key: string, v: unknown) => db.set(key, v),
        delete: (key: string) => db.delete(key),
      },
    },
    "@forge/api": {
      route: String.raw,
      asApp: () => ({
        requestJira: async (url: string) => {
          checks++;
          if (backgroundEmpty)
            return { ok: true, json: async () => ({ issues: [] }) };
          return mock["@forge/api"].asUser().requestJira(url);
        },
      }),
      asUser: () => ({
        requestTeamworkGraph: async (_q: string, args: any) =>
          respond
            ? respond(_q)
            : graphDown
              ? { ok: false, status: 403 }
              : {
                  ok: true,
                  json: async () => ({
                    data: {
                      jiraWorkItemHierarchy: {
                        edges: (graph
                          ? graph(_q, args.workItemAri)
                          : [args.workItemAri.replace(/123$/, "777")]
                        ).map((id) => ({ node: { id } })),
                      },
                    },
                  }),
                },
        requestJira: async (url: string, opts?: any) => {
          if (url.includes("issueLinkType"))
            return {
              ok: !denied,
              json: async () => ({
                issues: [
                  {
                    key: "OPS-2",
                    fields: {
                      issuelinks: [
                        {
                          type: { name: "Blocks" },
                          inwardIssue: { key: "OPS-7" },
                        },
                      ],
                    },
                  },
                ],
              }),
            };
          if (url === "/rest/api/3/myself")
            return {
              ok: !denied,
              status: 403,
              json: async () => ({ accountId: "jose-test", active: true }),
            };
          if (url.includes("/createmeta/"))
            return {
              ok: true,
              json: async () => ({ issueTypes: [{ name: "Tarea", id: "20" }] }),
            };
          if (url === "/rest/api/3/issue" && opts?.method === "POST") {
            writes.push(JSON.parse(opts.body));
            return { ok: true, json: async () => ({ key: "OPS-99" }) };
          }
          return {
            ok: !denied,
            status: 403,
            json: async () =>
              url.includes("/issue/")
                ? {
                    id: "123",
                    key: "OPS-2",
                    fields: {
                      description: {
                        content: [{ type: "text", text: "x".repeat(2000) }],
                      },
                      comment: { comments: [{ body: "Reviewed" }] },
                      project: { key: "OPS" },
                      issuelinks: [
                        {
                          type: { name: "Blocks" },
                          inwardIssue: {
                            id: "777",
                            key: "OPS-7",
                            fields: { summary: "Earlier" },
                          },
                        },
                        ...extra,
                      ],
                      components: [{ name: "Orders" }],
                    },
                  }
                : {
                    nextPageToken: paged ? "cursor" : undefined,
                    issues: [
                      ...(training
                        ? [
                            {
                              key: "OPS-4",
                              fields: {
                                summary: "Other",
                                assignee: { accountId: "b", displayName: "B" },
                                issuetype: { name: "Support" },
                              },
                            },
                          ]
                        : []),
                      ...(paged && url.includes("nextPageToken")
                        ? [
                            {
                              key: "OPS-3",
                              fields: {
                                summary: "Follow up",
                                assignee: { accountId: "a", displayName: "A" },
                                components: [{ name: "Orders" }],
                              },
                            },
                          ]
                        : []),
                      {
                        key: "OPS-2",
                        fields: {
                          summary: "Sample",
                          assignee: { accountId: "a", displayName: "A" },
                          issuetype: { name: "Task" },
                          components: [{ name: "Orders" }],
                        },
                      },
                    ],
                  },
          };
        },
        requestConfluence: async (url: string, options: any) => {
          if (url.startsWith("/wiki/api/v2/spaces?"))
            return {
              ok: !denied,
              json: async () =>
                url.includes("cursor=")
                  ? {
                      results: [
                        {
                          id: "16",
                          name: "My space",
                          key: "~private",
                          type: "personal",
                        },
                      ],
                    }
                  : {
                      results: [
                        { id: "14", name: "Support", key: "SUP" },
                        { id: "bad", name: "Invalid", key: "BAD" },
                      ],
                      _links: { next: "/wiki/api/v2/spaces?cursor=next" },
                    },
            };
          if (!options)
            return {
              ok: !denied,
              json: async () => ({
                results: [{ content: { id: "42", title: "Guide" } }],
              }),
            };
          writes.push({ url, options });
          return {
            ok: true,
            json: async () => ({ id: "543", ...JSON.parse(options.body) }),
          };
        },
      }),
    },
  };
  const mod = { exports: {} as any };
  const { createRequire } = await import("node:module");
  const localRequire = createRequire(process.cwd() + "/package.json");
  new Function("require", "module", "exports", outputFiles[0].text)(
    (name: string) => mock[name] || localRequire(name),
    mod,
    mod.exports,
  );
  const run = (action: string, payload: any = {}, accountId = "jose-test") =>
    actions[action]({
      context: { accountId, cloudId: "site" },
      payload: { project: "OPS", ...payload },
    });
  return {
    run,
    writes,
    deny: () => (denied = true),
    scheduled: mod.exports.monitorProjects,
    event: mod.exports.issueChanged,
    checks: () => checks,
    clear: (v: boolean) => {
      backgroundEmpty = v;
    },
    capture: mod.exports.captureInterview,
    coach: mod.exports.inspectProject,
    readCase: mod.exports.readCase,
  };
}
test("Jira scan and Rovo respect user failures and return evidence", async () => {
  const { run, deny, coach } = await sandbox();
  assert.equal((await run("scan")).tickets[0].area, "Orders");
  assert.deepEqual((await coach({ projectKey: "OPS" })).areas[0].evidence, [
    "OPS-2",
  ]);
  deny();
  await assert.rejects(run("scan"), /403/);
  await assert.rejects(coach({ projectKey: "OPS" }), /403/);
});
test("Private records and explicit publication", async () => {
  const { run, writes } = await sandbox();
  const id = "Orders/a",
    plan = {
      approved: true,
      answers: example,
      backup: { id: "b", name: "B" },
      proof: "",
      verified: false,
    };
  await run("save", { id, plan });
  assert.ok((await run("scan")).plans[id]);
  assert.deepEqual((await run("scan", {}, "second-account")).plans, {});
  assert.deepEqual((await run("scan", { project: "QA" })).plans, {});
  await assert.rejects(run("publish", { id, spaceId: "123" }));
  await assert.rejects(
    run("publish", {
      id,
      spaceId: "123",
      confirm: true,
      title: "RelayMind · Orders · OPS-2",
      answers: ["outdated"],
    }),
    /changed/,
  );
  await assert.rejects(
    run("publish", {
      id,
      spaceId: "123",
      confirm: true,
      title: "old title",
      answers: example,
    }),
    /changed/,
  );
  assert.equal(writes.length, 0);
  assert.equal(
    await run("publish", {
      id,
      spaceId: "123",
      confirm: true,
      title: "RelayMind · Orders · OPS-2",
      answers: example,
    }),
    "543",
  );
  assert.equal(writes[0].url, "/wiki/api/v2/pages");
  assert.equal(JSON.parse(writes[0].options.body).spaceId, "123");
});
test("Rovo merges repeated Jira pages and flags sparse evidence", async () => {
  const { coach } = await sandbox(true);
  const data = await coach({ projectKey: "OPS" });
  assert.equal(data.sampleSize, 2);
  assert.deepEqual(data.areas[0].evidence, ["OPS-2", "OPS-3"]);
  assert.equal(data.areas[0].confidence, "limited sample");
});
test("Ticket panel reads the issue's project and omits the current key", async () => {
  const { run } = await sandbox(true);
  const data = await run("ticket", { issue: "OPS-2" });
  assert.deepEqual(data.keys, ["OPS-3"]);
  assert.equal(data.area, "Orders");
  assert.equal(data.assigned, 2);
  assert.equal(data.score, null);
});
test("Ticket panel refuses invalid or unreadable issues", async () => {
  const { run, deny } = await sandbox();
  await assert.rejects(
    run("ticket", { issue: "OPS-2?fields=*" }),
    /Invalid issue/,
  );
  deny();
  await assert.rejects(run("ticket", { issue: "OPS-2" }), /Cannot read/);
});

test("practice requires consent, a current review and a visible partner, then reuses the task", async () => {
  const { run, writes } = await sandbox(false, true);
  const id = "Orders/a",
    plan = {
      approved: true,
      answers: example,
      backup: { id: "b", name: "B" },
      verified: false,
      proof: "private",
    };
  const payload = { id, answers: example, confirm: true, backup: "b" };
  await run("save", { id, plan });
  await assert.rejects(run("practice", { ...payload, confirm: false }));
  await assert.rejects(run("practice", { ...payload, answers: ["stale"] }));
  await assert.rejects(run("practice", { ...payload, backup: "a" }));
  await assert.rejects(run("practice", payload, "other"));
  assert.equal(writes.length, 0);
  assert.equal(await run("practice", payload), "OPS-99");
  assert.equal(await run("practice", payload), "OPS-99");
  assert.equal(writes.length, 1);
  assert.equal(writes[0].fields.assignee.accountId, "b");
  assert.equal(writes[0].fields.issuetype.id, "20");
  assert.ok(!JSON.stringify(writes).includes(example[0]));
  assert.ok(!JSON.stringify(writes).includes("private"));
});
test("case excerpts are bounded and respect Jira and Confluence access", async () => {
  const { readCase, run, deny } = await sandbox();
  const item = await readCase({ issueKey: "OPS-2" });
  assert.equal(item.description.length, 1600);
  assert.deepEqual(item.comments, ["Reviewed"]);
  await assert.rejects(readCase({ issueKey: "OPS-2?fields=*" }));
  assert.deepEqual((await run("guides", { term: "Team orders" })).items, [
    { title: "Guide", id: "42" },
  ]);
  assert.deepEqual((await run("dependencies", { issue: "OPS-2" })).items, [
    "Blocked by OPS-7 · Earlier",
  ]);
  deny();
  await assert.rejects(readCase({ issueKey: "OPS-2" }));
  assert.match(
    (await run("guides", { term: "Team orders" })).error,
    /unavailable/,
  );
  await assert.rejects(run("dependencies", { issue: "OPS-2" }));
});
test("Rovo drafts are private, source-checked and separate from approved plans", async () => {
  const { capture, run, deny } = await sandbox();
  const input = {
    issueKey: "OPS-2",
    preparation: "Gather the settlement ID and gateway response.",
    procedure:
      "1. Check the ledger.\n2. Reconcile the total and verify the result.",
    fallback: "Pause and escalate an ambiguous state to the lead.",
    trigger: example[0],
    execution: example[1],
    recovery: example[2],
    accountId: "victim",
    approved: true,
  };
  const user = { accountId: "jose-test" },
    fetch = (who?: string) => run("latestInterview", { area: "Orders" }, who);
  assert.equal((await capture(input, {})).saved, true);
  assert.deepEqual((await fetch()).record.answers, example);
  assert.equal((await fetch("victim")).record, null);
  await assert.rejects(capture({ ...input, recovery: "" }, user));
  await assert.rejects(capture({ ...input, trigger: "a".repeat(1401) }, user));
  await assert.rejects(capture({ ...input, procedure: "" }, user));
  assert.equal((await capture(input, user)).saved, true);
  assert.equal((await fetch("victim")).record, null);
  assert.equal(
    (await run("latestInterview", { area: "Orders", project: "QA" })).record,
    null,
  );
  const { record } = await fetch();
  assert.deepEqual(record.answers, example);
  assert.deepEqual(record.guide, [
    input.preparation,
    input.procedure,
    input.fallback,
  ]);
  assert.equal(record.approved, undefined);
  assert.deepEqual((await run("scan")).plans, {});
  deny();
  await assert.rejects(fetch());
  await assert.rejects(capture(input, user));
  await assert.rejects(capture(input, {}), /403/);
});

test("Jira fallback preserves direction and discloses missing Graph access", async () => {
  const { run } = await sandbox(false, false, true);
  assert.deepEqual(await run("dependencies", { issue: "OPS-2" }), {
    available: true,
    items: ["Blocked by OPS-7 · Earlier"],
    source: "Jira",
    reason: "HTTP 403",
    total: 1,
    relations: [
      {
        key: "OPS-7",
        direction: "Blocked by",
        status: "",
        summary: "Earlier",
        graph: null,
      },
    ],
  });
});

test("Graph responds directly with a site-scoped Jira issue ARI", async () => {
  const { run } = await sandbox();
  const r = await run("dependencies", { issue: "OPS-2" });
  assert.equal(r.source, "Teamwork Graph");
  assert.equal(r.items[0], "Blocked by OPS-7 · Earlier");
});

test("Confluence draft checks user, exact review and source, excludes interview notes and deduplicates", async () => {
  const { run, writes, capture, deny } = await sandbox();
  const input = {
    issueKey: "OPS-2",
    trigger: "Private trigger details",
    execution: "Private interview notes",
    recovery: "Private recovery notes",
    preparation: example[0],
    procedure: example[1],
    fallback: example[2],
  };
  await capture(input, { accountId: "jose-test" });
  const { record } = await run("latestInterview", { area: "Orders" });
  const args = {
    area: "Orders",
    savedAt: record.savedAt,
    guide: record.guide,
    spaceId: "123",
    confirm: true,
  };
  for (const mod of [
    { confirm: false },
    { guide: [] },
    { savedAt: "old" },
    { spaceId: "x" },
  ])
    await assert.rejects(run("createDraft", { ...args, ...mod }));
  await assert.rejects(run("createDraft", args, "other"));
  assert.equal(writes.length, 0);
  assert.equal(await run("createDraft", args), "543");
  assert.equal(await run("createDraft", args), "543");
  assert.equal(writes.length, 1);
  const page = JSON.parse(writes[0].options.body);
  assert.equal(page.status, "draft");
  assert.ok(!page.body.value.includes("Private"));
  assert.ok(page.body.value.includes(example[0]));
  deny();
  await assert.rejects(run("createDraft", args));
});

test("space picker follows pagination and never substitutes a destination on failure", async () => {
  const { run, deny } = await sandbox();
  assert.deepEqual((await run("spaces")).items, [
    { id: "16", name: "My space", key: "Personal" },
    { id: "14", name: "Support", key: "SUP" },
  ]);
  deny();
  await assert.rejects(run("spaces"));
});

test("project blocker lookup is bounded to a valid issue project and handles denied searches", async () => {
  const { run, deny } = await sandbox();
  await assert.rejects(
    run("recentBlocker", { issue: "OPS OR project = QA-1" }),
  );
  const r = await run("recentBlocker", { issue: "OPS-9" });
  assert.equal(r.issue, "OPS-2");
  assert.equal(r.source, "Teamwork Graph");
  deny();
  assert.match(
    (await run("recentBlocker", { issue: "OPS-9" })).message,
    /Cannot search/,
  );
});

test("partial Graph data keeps every visible Jira direction and ignores foreign IDs", async () => {
  const { run } = await sandbox(
    false,
    false,
    false,
    () => ["777", "ari:cloud:jira:foreign:issue/888", "999"],
    [
      {
        type: { name: "Blocks" },
        outwardIssue: { id: "888", key: "OPS-8", fields: { summary: "Next" } },
      },
      { type: { name: "Relates" }, outwardIssue: { id: "999", key: "OPS-9" } },
    ],
  );
  const r = await run("dependencies", { issue: "OPS-2" });
  assert.deepEqual(r.items, [
    "Blocked by OPS-7 · Earlier",
    "Blocks OPS-8 · Next",
  ]);
  assert.match(r.reason, /1\/2 links matched/);
  assert.equal(r.relations[0].graph, "Blocking link");
  assert.equal(r.relations[1].graph, null);
});
test("generic and reverse Graph edges need a Jira blocking link", async () => {
  for (const reverse of [false, true]) {
    const calls: string[] = [];
    const { run } = await sandbox(false, false, false, (q, ari) => {
      calls.push(ari);
      if (reverse) return ari.endsWith("/777") ? ["123"] : [];
      return q.includes("[LINKED]") ? ["777", "999"] : [];
    });
    const r = await run("dependencies", { issue: "OPS-2" });
    assert.equal(calls[0], "ari:cloud:jira:site:issue/123");
    assert.equal(calls.length, reverse ? 3 : 2);
    assert.equal(r.source, "Teamwork Graph + Jira");
    assert.deepEqual(r.items, ["Blocked by OPS-7 · Earlier"]);
  }
});
test("empty Graph never suppresses a Jira dependency", async () => {
  const { run } = await sandbox(false, false, false, () => []);
  const r = await run("dependencies", { issue: "OPS-2" });
  assert.equal(r.source, "Jira");
  assert.match(r.reason, /0\/1 links matched/);

  assert.equal(r.relations[0].graph, null);
  assert.equal(r.items.length, 1);
});
test("Graph organization denial is explicit, sanitized and never retried", async () => {
  let calls = 0;
  const { run } = await sandbox(false, false, false, undefined, [], () => {
    calls++;
    return {
      ok: true,
      json: async () => ({
        errors: [
          {
            message:
              "User is not permitted to query this organization private-id",
          },
        ],
      }),
    };
  });
  const r = await run("dependencies", { issue: "OPS-2" });
  assert.equal(calls, 1);
  assert.equal(r.reason, "organization access denied");
  assert.equal(r.relations[0].graph, null);
});
test("a transient gateway error gets one retry and can confirm the visible link", async () => {
  let calls = 0;
  const { run } = await sandbox(false, false, false, undefined, [], () =>
    ++calls === 1
      ? { ok: false, status: 503 }
      : {
          ok: true,
          json: async () => ({
            data: {
              jiraWorkItemHierarchy: { edges: [{ node: { id: "777" } }] },
            },
          }),
        },
  );
  const r = await run("dependencies", { issue: "OPS-2" });
  assert.equal(calls, 2);
  assert.equal(r.relations[0].graph, "Blocking link");
});
test("a null Graph response can recover without retrying partial edges", async () => {
  let calls = 0;
  const { run } = await sandbox(false, false, false, undefined, [], () => ({
    ok: true,
    json: async () => ({
      errors: [{ message: "NullValueInNonNullableField" }],
      data:
        ++calls === 1
          ? null
          : {
              jiraWorkItemHierarchy: { edges: [null, { node: { id: "777" } }] },
            },
    }),
  }));
  const r = await run("dependencies", { issue: "OPS-2" });
  assert.equal(calls, 2);
  assert.equal(r.relations[0].graph, "Blocking link");
  assert.match(r.reason, /incomplete data/);
});
test("validation errors do not imply a schema defect or trigger retries", async () => {
  let calls = 0;
  const { run } = await sandbox(false, false, false, undefined, [], () => ({
    ok: true,
    json: async () => {
      calls++;
      return {
        errors: [{ extensions: { classification: "ValidationError" } }],
      };
    },
  }));
  const r = await run("dependencies", { issue: "OPS-2" });
  assert.equal(calls, 1);
  assert.equal(r.reason, "Graph validation failed");
});

test("Monitoring is private, requires visible work and allows removal after access loss", async () => {
  const { run, deny } = await sandbox();
  await run("watch", { enabled: true });
  assert.deepEqual((await run("watches")).projects, ["OPS"]);
  assert.deepEqual((await run("watches", {}, "other")).projects, []);
  await assert.rejects(run("monitorStatus", {}, "other"), /not watched/);
  await assert.rejects(run("watches", {}, ""), /Sign in/);
  deny();
  await assert.rejects(run("monitorStatus"), /403/);
  await assert.rejects(run("watch", { enabled: true, project: "XYZ" }), /403/);
  await run("watch", { enabled: false });
  assert.deepEqual((await run("watches")).projects, []);
});
test("Reviewed coverage gaps reappear after resolution and recurrence while away", async () => {
  const { run, scheduled, clear } = await sandbox();
  await run("watch", { enabled: true });
  const first = await run("monitorStatus");
  assert.equal(first.alerts[0].kind, "Single assignee");
  assert.equal(first.alerts[0].assigned, 1);
  await run("monitorStatus", { review: [first.alerts[0].token] });
  await scheduled();
  assert.equal((await run("monitorStatus")).alerts.length, 0);
  clear(true);
  await scheduled();
  await new Promise((resolve) => setTimeout(resolve, 5));
  clear(false);
  await scheduled();
  assert.equal((await run("monitorStatus")).alerts.length, 1);
});
test("Events ignore unwatched projects, throttle repeats and respect unsubscribe", async () => {
  const { run, checks, event, scheduled } = await sandbox();
  await event({ issue: { key: "OPS-1" } });
  assert.equal(checks(), 0);
  await run("watch", { enabled: true });
  await event({ issue: { key: "OPS-2" } });
  await event({ issue: { key: "OTHER-2" } });
  assert.equal(checks(), 1);
  await run("watch", { enabled: false });
  await scheduled();
  assert.equal(checks(), 1);
});
test("Monitoring validates projects, avoids duplicates and caps subscriptions", async () => {
  const { run } = await sandbox();
  for (const project of ["AA", "BB", "CC", "DD", "EE", "EE"])
    await run("watch", { project, enabled: true });
  assert.equal((await run("watches")).projects.length, 5);
  await assert.rejects(run("watch", { project: "FF", enabled: true }), /five/);
  await assert.rejects(
    run("watch", { project: "AA OR BB", enabled: true }),
    /project key/,
  );
});
