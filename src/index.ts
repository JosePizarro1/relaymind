import Resolver from "@forge/resolver";
import api, { route } from "@forge/api";
import { kvs, WhereConditions } from "@forge/kvs";
import { createHash } from "node:crypto";
import { group, projectKey, risk, Ticket, Plan } from "./model";
const resolver = new Resolver();
import { guides, dependencies, recentBlocker } from "./context";
export { readCase, guides } from "./context";
import { validDraft, confirmed } from "./model";
import { issueKey } from "./context";
import type { Interview } from "./model";
function interviewKey(
  account: string | undefined,
  project: string,
  area: string,
) {
  return "interview-" + storageKey(account, project, area);
}
async function sourceGroup(value: unknown) {
  const key = issueKey(value);
  const response = await api
    .asUser()
    .requestJira(
      route`/rest/api/3/issue/${key}?fields=project,components,issuetype`,
    );
  if (!response.ok) throw Error("Check access to the source issue.");
  const { fields, key: actual } = await response.json();
  const project = projectKey(fields.project.key);
  const area = fields.components?.[0]?.name || fields.issuetype?.name;
  if (!area || actual !== key || !key.startsWith(project + "-"))
    throw Error("Review the current Jira issue key.");
  return { area, project, key };
}
export async function captureInterview(
  payload: {
    issueKey: string;
    trigger: string;
    execution: string;
    recovery: string;
    preparation: string;
    procedure: string;
    fallback: string;
  },
  context: { accountId?: string },
) {
  // A Rovo invocation can lack the accountId that UI resolvers receive.
  // Only Jira's authenticated response may supply the missing identity.
  let viewer = context?.accountId;
  if (!viewer) {
    const me = await api.asUser().requestJira(route`/rest/api/3/myself`);
    if (!me.ok)
      throw Error(
        "Jira could not verify the signed-in user (" + me.status + ").",
      );
    const current = await me.json();
    if (
      typeof current.accountId !== "string" ||
      !current.accountId ||
      current.active === false ||
      current.accountType === "app"
    )
      throw Error("A signed-in user is required.");
    viewer = current.accountId;
  }
  const answers = [payload.trigger, payload.execution, payload.recovery];
  if (!validDraft({ answers }))
    throw Error("Provide three reviewed answers of 12–1400 characters each.");
  const guide = [payload.preparation, payload.procedure, payload.fallback];
  if (!validDraft({ answers: guide }))
    throw Error(
      "Provide three complete guide sections of 12–1400 characters each.",
    );
  const { area, project, key } = await sourceGroup(payload.issueKey);
  const record: Interview = {
    issue: key,
    answers: answers.map((s) => s.trim()),
    guide: guide.map((s) => s.trim()),
    savedAt: new Date().toISOString(),
  };
  await kvs.set(interviewKey(viewer, project, area), record, {
    ttl: { value: 30, unit: "DAYS" },
  });
  return { saved: true, project, area, issue: key, retentionDays: 30 };
}
resolver.define("latestInterview", async ({ payload, context }) => {
  const project = projectKey(payload.project);
  const record = await kvs.get<Interview>(
    interviewKey(context.accountId, project, payload.area),
  );
  if (!record) return { record: null };
  const source = await sourceGroup(record.issue);
  if (source.area !== payload.area || source.project !== project)
    throw Error("Source group changed.");
  return { record };
});
resolver.define("projects", async () => {
  const res = await api
    .asUser()
    .requestJira(route`/rest/api/3/project/search?maxResults=100&orderBy=name`);
  if (!res.ok) throw Error("Enter the project key manually.");
  return (await res.json()).values.map((p: any) => ({
    key: p.key,
    name: p.name,
  }));
});
resolver.define("guides", async ({ payload }) => {
  try {
    return { items: await guides({ term: payload.term }), error: "" };
  } catch (e) {
    const status = String(e).match(/HTTP (\d{3})/)?.[1];
    return {
      items: [],
      error:
        "Confluence search unavailable" +
        (status ? " (HTTP " + status + ")" : "") +
        ". Check installation and page access.",
    };
  }
});
resolver.define("recentBlocker", ({ payload, context }) =>
  recentBlocker(payload.issue, context.cloudId),
);
resolver.define("dependencies", ({ payload, context }) =>
  dependencies(payload.issue, context.cloudId),
);
resolver.define("practice", async ({ payload, context }) => {
  const { project, id, backup, confirm } = payload;
  const plan = await kvs.get<Plan>(storageKey(context.accountId, project, id));
  if (
    confirm !== true ||
    !plan?.approved ||
    !validDraft(plan) ||
    !backup ||
    backup !== plan.backup.id ||
    JSON.stringify(payload.answers) !== JSON.stringify(plan.answers)
  )
    throw Error("Review the saved plan and partner before creating a task.");
  const tickets = await load(project);
  const area = group(tickets).find((a) => a.id === id);
  if (
    !area?.lead ||
    area.lead.id === backup ||
    !tickets.some((t) => t.owner?.id === backup)
  )
    throw Error("Refresh the project and select a distinct visible partner.");
  const key =
    "practice-" +
    createHash("sha256")
      .update(
        JSON.stringify([context.accountId, project, id, backup, plan.answers]),
      )
      .digest("hex");
  const existing = await kvs.get<string>(key);
  if (existing === "pending")
    throw Error("Check Jira for an earlier request before retrying.");
  if (existing) return existing;
  const meta = await api
    .asUser()
    .requestJira(route`/rest/api/3/issue/createmeta/${project}/issuetypes`);
  if (!meta.ok) throw Error("Check Jira create permissions.");
  const type = (await meta.json()).issueTypes?.find(
    (t: any) => !t.subtask && /^(task|tarea)$/i.test(t.name),
  );
  if (!type) throw Error("This project needs a Task or Tarea issue type.");
  const fields = {
    project: { key: project },
    issuetype: { id: type.id },
    assignee: { accountId: backup },
    summary: ("Practice handover · " + area.area).slice(0, 240),
    description: {
      type: "doc",
      version: 1,
      content: [
        "Use the reviewed guide to complete an independent, safe run with a witness.",
        "Record the result, recovery check and any gaps. Remove sensitive details before sharing.",
      ].map((text) => ({
        type: "paragraph",
        content: [{ type: "text", text }],
      })),
    },
  };
  await kvs.set(key, "pending", {
    keyPolicy: "FAIL_IF_EXISTS",
    ttl: { value: 10, unit: "MINUTES" },
  });
  const res = await api.asUser().requestJira(route`/rest/api/3/issue`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fields }),
  });
  if (!res.ok) {
    if (res.status < 500) await kvs.delete(key);
    throw Error(
      "Jira " +
        res.status +
        ". Check required fields and permission to assign tasks. Verify Jira before retrying.",
    );
  }
  const created = (await res.json()).key;
  if (!created) throw Error("Check Jira before retrying.");
  await kvs.set(key, created);
  return created;
});
async function load(key: string, background = false) {
  const jql =
    "project = " +
    projectKey(key) +
    " AND statusCategory = Done ORDER BY updated DESC";
  const issues = new Map<string, any>();
  const seen = new Set<string>();
  let cursor: string | undefined;
  for (let page = 0; page < 5 && issues.size < 100; page++) {
    const endpoint = cursor
      ? route`/rest/api/3/search/jql?jql=${jql}&fields=summary,assignee,components,issuetype,timespent,priority,issuelinks&maxResults=100&nextPageToken=${cursor}`
      : route`/rest/api/3/search/jql?jql=${jql}&fields=summary,assignee,components,issuetype,timespent,priority,issuelinks&maxResults=100`;
    const res = await (background ? api.asApp() : api.asUser()).requestJira(
      endpoint,
    );
    if (!res.ok)
      throw Error(
        "Jira search failed (" +
          res.status +
          "). Check project access and consent.",
      );
    const data = await res.json();
    for (const ticket of data.issues)
      if (issues.size < 100) issues.set(ticket.key, ticket);
    cursor = data.nextPageToken;
    if (!cursor || seen.has(cursor) || data.isLast) break;
    seen.add(cursor);
  }
  return [...issues.values()].map((i): Ticket => {
    const f = i.fields;
    return {
      key: i.key,
      summary: f.summary,
      ...(f.timespent > 0 ? { effort: f.timespent } : {}),
      ...(f.priority?.name
        ? {
            highPriority:
              /^(highest|high|critical|blocker|alta|muy alta|máxima|crítica)$/i.test(
                f.priority.name,
              ),
          }
        : {}),
      ...(Array.isArray(f.issuelinks)
        ? {
            blocks: f.issuelinks.some(
              (link: any) =>
                link.outwardIssue &&
                /^(blocks|bloquea)$/i.test(link.type?.outward),
            ),
          }
        : {}),
      area: f.components?.[0]?.name || f.issuetype.name,
      owner: f.assignee
        ? { id: f.assignee.accountId, name: f.assignee.displayName }
        : null,
    };
  }) as Ticket[];
}
function storageKey(account: string | undefined, project: string, id: string) {
  if (!account || typeof id !== "string" || id.length > 3000)
    throw Error("Invalid workspace");
  return (
    "rm-" +
    createHash("sha256")
      .update(JSON.stringify([account, projectKey(project), id]))
      .digest("hex")
  );
}
resolver.define("ticket", async ({ payload, context }) => {
  const issue = payload.issue;
  if (
    typeof issue !== "string" ||
    !/^[A-Z][A-Z0-9_]{1,29}-[1-9][0-9]*$/.test(issue)
  )
    throw Error("Invalid issue key");
  const response = await api
    .asUser()
    .requestJira(
      route`/rest/api/3/issue/${issue}?fields=project,components,issuetype`,
    );
  if (!response.ok) throw Error("Cannot read this Jira ticket.");
  const { fields } = await response.json();
  const project = projectKey(fields.project.key);
  const area = fields.components?.[0]?.name || fields.issuetype.name;
  const found = group(await load(project)).find((a) => a.area === area);
  if (!found) return { area, assigned: 0, score: null, lead: null, keys: [] };
  const plan = await kvs.get<Plan>(
    storageKey(context.accountId, project, found.id),
  );
  return {
    area,
    assigned: found.assigned,
    score: risk(found, plan),
    lead: found.lead?.name || null,
    keys: found.items
      .filter((t) => t.key !== issue)
      .slice(0, 3)
      .map((t) => t.key),
  };
});
// Background checks run as the app. Only digests and operational state survive.
// Interactive results always come from a fresh asUser query and private plans.
const digest = (v: unknown) =>
  createHash("sha256").update(JSON.stringify(v)).digest("hex");
function watchKey(account?: string) {
  if (!account) throw Error("Sign in to monitor projects.");
  return "watch-" + digest(account);
}
function signals(tickets: Ticket[], plans: Record<string, Plan>) {
  return group(tickets).flatMap((a) => {
    const plan = plans[a.id],
      score = risk(a, plan);
    const kind =
      (score ?? 0) >= 75
        ? "Critical"
        : a.ranked.length === 1 && !confirmed(a, plan)
          ? "Single assignee"
          : "";
    return kind
      ? [
          {
            id: a.id,
            area: a.area,
            token: digest([a.id, kind]),
            kind,
            assigned: a.assigned,
          },
        ]
      : [];
  });
}
type Pulse = {
  checked: number;
  signals: Record<string, number>;
  failed: boolean;
};
const monitorPrefix = "monitor-v1-";
async function checkProject(project: string, scheduled = false) {
  const key = "pulse-" + project;
  const last = await kvs.get<Pulse>(key);
  if (!scheduled && last && Date.now() - last.checked < 60000) return;
  const watcher = await kvs
    .query()
    .where("key", WhereConditions.beginsWith(monitorPrefix + project + "-"))
    .getOne();
  if (!watcher) return;
  const ttl = { value: 2, unit: "DAYS" as const };
  try {
    const tickets = await load(project, true);
    const current = Object.fromEntries(
      signals(tickets, {}).map((s) => [
        s.token,
        last?.signals[s.token] ?? (last?.checked ? Date.now() : 0),
      ]),
    );
    await kvs.set(
      key,
      { checked: Date.now(), signals: current, failed: false },
      { ttl },
    );
  } catch {
    await kvs.set(
      key,
      {
        checked: last?.checked ?? 0,
        signals: last?.signals ?? {},
        failed: true,
      },
      { ttl },
    );
    console.warn("RelayMind background check failed. Scheduled retry pending.");
  }
}
export async function issueChanged(event: { issue?: { key?: string } }) {
  const match = /^([A-Z][A-Z0-9_]{1,29})-\d+$/.exec(event.issue?.key ?? "");
  if (match) await checkProject(match[1]);
}
export async function monitorProjects() {
  const bookmark = "monitor-cursor";
  const cursor = await kvs.get<string>(bookmark);
  const q = kvs
    .query()
    .where("key", WhereConditions.beginsWith(monitorPrefix))
    .limit(25);
  if (cursor) q.cursor(cursor);
  let batch;
  try {
    batch = await q.getMany<string>();
  } catch (e) {
    if (cursor) await kvs.delete(bookmark);
    throw e;
  }
  const projects = [
    ...new Set(batch.results.map((row) => projectKey(row.value))),
  ];
  for (let i = 0; i < projects.length; i += 4)
    await Promise.all(
      projects.slice(i, i + 4).map((p) => checkProject(p, true)),
    );
  if (batch.nextCursor) await kvs.set(bookmark, batch.nextCursor);
  else if (cursor) await kvs.delete(bookmark);
}
resolver.define("watches", async ({ context }) => ({
  projects: (await kvs.get<string[]>(watchKey(context.accountId))) ?? [],
}));
resolver.define("watch", async ({ context, payload }) => {
  const key = watchKey(context.accountId),
    project = projectKey(payload.project);
  const membership = monitorPrefix + project + "-" + key;
  const saved = (await kvs.get<string[]>(key)) ?? [];
  let projects = saved.filter((p) => p !== project);
  if (payload.enabled === true) {
    if (projects.length >= 5) throw Error("Choose up to five projects.");
    if (!(await load(project)).length)
      throw Error("No accessible completed tickets.");
    projects = [project, ...projects];
    await kvs.set(membership, project);
  } else if (payload.enabled === false) {
    await kvs.delete(membership);
    await kvs.delete(key + "-seen-" + project);
  } else throw Error("Choose a monitoring state.");
  await kvs.set(key, projects);
  if (payload.enabled)
    await checkProject(project).catch(() =>
      console.warn("Pending first scheduled check"),
    );
  return { projects };
});
resolver.define("monitorStatus", async ({ context, payload }) => {
  const key = watchKey(context.accountId),
    project = projectKey(payload.project);
  if (!(await kvs.get<string[]>(key))?.includes(project))
    throw Error("Project not watched.");
  const { tickets, plans } = await scanProject(project, context.accountId);
  if (!tickets.length) throw Error("No visible work.");
  const seenKey = key + "-seen-" + project;
  const [seen, pulse] = await Promise.all([
    kvs.get<Record<string, number>>(seenKey),
    kvs.get<Pulse>("pulse-" + project),
  ]);
  const active = signals(tickets, plans);
  if (payload.review !== undefined && !Array.isArray(payload.review))
    throw Error("Invalid selection");
  const reviewed: Record<string, number> = {};
  for (const { token } of active) {
    const since = pulse?.signals[token] ?? 0;
    if (payload.review?.includes(token)) reviewed[token] = Date.now();
    else if (seen?.[token] && seen[token] >= since)
      reviewed[token] = seen[token];
  }
  if (
    payload.review ||
    Object.keys(seen ?? {}).length !== Object.keys(reviewed).length
  )
    await kvs.set(seenKey, reviewed);
  return {
    count: tickets.length,
    alerts: active.filter((s) => !reviewed[s.token]),
    background: pulse?.failed
      ? "Delayed"
      : pulse?.checked
        ? "Active"
        : "Pending",
  };
});
resolver.define("scan", async ({ payload, context }) =>
  scanProject(payload.project, context.accountId),
);
async function scanProject(project: string, account: string | undefined) {
  const tickets = await load(project);
  const plans: Record<string, Plan> = {};
  const areas = group(tickets);
  for (let i = 0; i < areas.length; i += 8)
    await Promise.all(
      areas.slice(i, i + 8).map(async (a) => {
        const p = await kvs.get<Plan>(storageKey(account, project, a.id));
        if (p) plans[a.id] = p;
      }),
    );
  return { tickets, plans };
}
resolver.define("save", async ({ payload, context }) => {
  const key = storageKey(context.accountId, payload.project, payload.id);
  const p = payload.plan;
  if (!p) return kvs.delete(key);
  if (
    JSON.stringify(p).length > 24000 ||
    !Array.isArray(p.answers) ||
    p.answers.length !== 3 ||
    !p.answers.every(
      (x: unknown) => typeof x === "string" && x.length <= 1400,
    ) ||
    (p.documentation !== undefined &&
      !["covered", "missing", "unknown"].includes(p.documentation)) ||
    typeof p.proof !== "string" ||
    typeof p.backup?.name !== "string" ||
    typeof p.backup.id !== "string" ||
    typeof p.approved !== "boolean" ||
    typeof p.verified !== "boolean"
  )
    throw Error("Invalid plan");
  await kvs.set(key, p);
  return true;
});
resolver.define("publish", ({ payload, context }) =>
  publishPlan(payload, context.accountId),
);
import { draftPage } from "./model";
resolver.define("spaces", async () => {
  const spaces = new Map<string, { id: string; name: string; key: string }>();
  let cursor: string | undefined;
  for (let i = 0; i < 5; i++) {
    const res = await api
      .asUser()
      .requestConfluence(
        cursor
          ? route`/wiki/api/v2/spaces?status=current&limit=100&cursor=${cursor}`
          : route`/wiki/api/v2/spaces?status=current&limit=100`,
      );
    if (!res.ok) throw Error("Cannot list spaces (" + res.status + ")");
    const { results, _links } = await res.json();
    for (const r of results) {
      if (/^\d+$/.test(r.id) && r.name && r.key)
        spaces.set(String(r.id), {
          id: String(r.id),
          name: r.name,
          key: r.type === "personal" ? "Personal" : r.key,
        });
    }
    if (!_links?.next) break;
    const next = new URL(
      _links.next,
      "https://example.invalid",
    ).searchParams.get("cursor");
    if (!next || next === cursor) break;
    cursor = next;
  }
  return {
    items: [...spaces.values()].sort((a, b) => a.name.localeCompare(b.name)),
  };
});
resolver.define("createDraft", async ({ payload, context }) => {
  if (payload.confirm !== true) throw Error("Confirm draft creation.");
  const record = await kvs.get<Interview>(
    interviewKey(context.accountId, payload.project, payload.area),
  );
  if (
    !record?.guide ||
    record.savedAt !== payload.savedAt ||
    JSON.stringify(record.guide) !== JSON.stringify(payload.guide)
  )
    throw Error("Reload and review the latest guide.");
  const source = await sourceGroup(record.issue);
  if (source.project !== payload.project || source.area !== payload.area)
    throw Error("Source group changed.");
  const page = draftPage(payload.spaceId, record);
  return writePage(page, context.accountId);
});

export const handler = resolver.getDefinitions();
export async function inspectProject(payload: { projectKey: string }) {
  const areas = group(await load(projectKey(payload.projectKey)));
  return {
    basis:
      "Up to 100 recently updated completed tickets. Assignment is a proxy, not proof of expertise. Baseline excludes private handover records.",
    sampleSize: areas.reduce((sum, a) => sum + a.items.length, 0),
    areas: areas
      .sort((left, right) => (risk(right) ?? -1) - (risk(left) ?? -1))
      .slice(0, 12)
      .map((a) => ({
        name: a.area,
        lead: a.lead?.name,
        assigned: a.assigned,
        share: a.share,
        risk: risk(a),
        evidence: a.items
          .filter((i) => i.owner?.id === a.lead?.id && i.owner)
          .slice(0, 5)
          .map((i) => i.key),
        otherAssignees: Math.max(0, a.ranked.length - 1),
        confidence:
          a.assigned < 10 ? "limited sample" : "review with process owner",
      })),
  };
}

import { guidePage } from "./model";
async function publishPlan(payload: any, account?: string) {
  const key = storageKey(account, payload.project, payload.id);
  const plan = await kvs.get<Plan>(key);
  const area = group(await load(payload.project)).find(
    (a) => a.id === payload.id,
  );
  if (!area || !plan || payload.confirm !== true)
    throw Error("Reload the saved handover before publishing.");
  const page = guidePage(payload.spaceId, area, plan);
  if (
    page.title !== payload.title ||
    JSON.stringify(plan.answers) !== JSON.stringify(payload.answers)
  )
    throw Error(
      "The guide changed. Reload Jira and review the updated version before publishing.",
    );
  return writePage(page, account);
}
async function writePage(page: ReturnType<typeof guidePage>, account?: string) {
  if (!account) throw Error("Authentication required.");
  const receipt =
    "page-" +
    createHash("sha256")
      .update(JSON.stringify([account, page]))
      .digest("hex");
  const old = await kvs.get<string>(receipt);
  if (old === "pending")
    throw Error("This request is pending. Check Confluence.");
  if (old) return old;
  await kvs.set(receipt, "pending", {
    keyPolicy: "FAIL_IF_EXISTS",
    ttl: { unit: "MINUTES", value: 10 },
  });
  const res = await api.asUser().requestConfluence(route`/wiki/api/v2/pages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(page),
  });
  if (!res.ok) {
    if (res.status < 500) await kvs.delete(receipt);
    throw Error(
      "Confluence " + res.status + ". Check space access and duplicate titles.",
    );
  }
  const result = await res.json();
  if (
    !/^\d+$/.test(result.id) ||
    result.status !== page.status ||
    String(result.spaceId) !== page.spaceId
  )
    throw Error("Unexpected response. Check Confluence before retrying.");
  await kvs.set(receipt, String(result.id), {
    ttl: { unit: "DAYS", value: 1 },
  });
  return String(result.id);
}
