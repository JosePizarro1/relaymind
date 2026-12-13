import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { example } from "../ui/sample";

async function sandbox(paged = false) {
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
  let denied = false;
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
      kvs: {
        get: (key: string) => db.get(key),
        set: (key: string, v: unknown) => db.set(key, v),
        delete: (key: string) => db.delete(key),
      },
    },
    "@forge/api": {
      route: String.raw,
      asUser: () => ({
        requestJira: async (url: string) => ({
          ok: !denied,
          status: 403,
          json: async () =>
            url.includes("/issue/")
              ? {
                  fields: {
                    project: { key: "OPS" },
                    components: [{ name: "Orders" }],
                  },
                }
              : {
                  nextPageToken: paged ? "cursor" : undefined,
                  issues: [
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
        }),
        requestConfluence: async (url: string, options: any) => {
          writes.push({ url, options });
          return { ok: true, json: async () => ({ id: "543" }) };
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
      context: { accountId },
      payload: { project: "OPS", ...payload },
    });
  return {
    run,
    writes,
    deny: () => (denied = true),
    coach: mod.exports.inspectProject,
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
  assert.equal(data.score, 85);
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
