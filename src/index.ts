import Resolver from "@forge/resolver";
import api, { route } from "@forge/api";
import { kvs } from "@forge/kvs";
import { createHash } from "node:crypto";
import { group, projectKey, risk, Ticket, Plan } from "./model";
const resolver = new Resolver();
async function load(key: string) {
  const jql =
    "project = " +
    projectKey(key) +
    " AND statusCategory = Done ORDER BY updated DESC";
  const issues = new Map<string, any>();
  const seen = new Set<string>();
  let cursor: string | undefined;
  for (let page = 0; page < 5 && issues.size < 100; page++) {
    const endpoint = cursor
      ? route`/rest/api/3/search/jql?jql=${jql}&fields=summary,assignee,components,issuetype&maxResults=100&nextPageToken=${cursor}`
      : route`/rest/api/3/search/jql?jql=${jql}&fields=summary,assignee,components,issuetype&maxResults=100`;
    const res = await api.asUser().requestJira(endpoint);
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
resolver.define("scan", async ({ payload, context }) => {
  const tickets = await load(payload.project);
  const plans: Record<string, Plan> = {};
  const areas = group(tickets);
  for (let i = 0; i < areas.length; i += 8)
    await Promise.all(
      areas.slice(i, i + 8).map(async (a) => {
        const p = await kvs.get<Plan>(
          storageKey(context.accountId, payload.project, a.id),
        );
        if (p) plans[a.id] = p;
      }),
    );
  return { tickets, plans };
});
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
          a.assigned < 3 ? "limited sample" : "review with process owner",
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
  const res = await api.asUser().requestConfluence(route`/wiki/api/v2/pages`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(page),
  });
  if (!res.ok)
    throw Error(
      "Confluence " +
        res.status +
        ": check space access, app installation and duplicate titles.",
    );
  const result = await res.json();
  return String(result.id);
}
