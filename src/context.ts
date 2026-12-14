import api, { route } from "@forge/api";
export function issueKey(value: unknown) {
  if (
    typeof value !== "string" ||
    !/^[A-Z][A-Z0-9_]{1,29}-[1-9][0-9]*$/.test(value)
  )
    throw Error("Invalid issue key");
  return value;
}
function plain(node: any): string {
  if (typeof node === "string") return node;
  if (node?.type === "text") return node.text;
  return Array.isArray(node?.content) ? node.content.map(plain).join(" ") : "";
}
export async function readCase(payload: { issueKey: string }) {
  const issue = issueKey(payload.issueKey);
  const response = await api
    .asUser()
    .requestJira(
      route`/rest/api/3/issue/${issue}?fields=summary,description,resolution,comment,components,issuetype`,
    );
  if (!response.ok) throw Error("Cannot read issue in Jira");
  const { fields: f, key } = await response.json();
  return {
    key,
    area: f.components?.[0]?.name || f.issuetype.name,
    summary: f.summary,
    description: plain(f.description).slice(0, 1600),
    resolution: f.resolution?.name ?? null,
    comments: (f.comment?.comments ?? [])
      .slice(-3)
      .map((c: any) => plain(c.body).slice(0, 600)),
  };
}
export async function guides(payload: { term: string }) {
  if (typeof payload.term !== "string") throw Error("Invalid search");
  const words = payload.term
    .match(/[\p{L}\p{N}]+/gu)
    ?.slice(0, 8)
    .join(" ")
    .slice(0, 100);
  if (!words) throw Error("Enter a topic");
  const cql = 'type = page AND text ~ "' + words + '"';
  const response = await api
    .asUser()
    .requestConfluence(route`/wiki/rest/api/search?cql=${cql}&limit=5`);
  if (!response.ok)
    throw Error(
      "Confluence search returned HTTP " +
        response.status +
        ". Check page access and installation.",
    );
  const data = await response.json();
  return data.results
    .filter((r: any) => /^\d+$/.test(r.content?.id))
    .map((r: any) => ({
      id: String(r.content.id),
      title: r.title || r.content.title,
    }));
}
function blocking(link: any) {
  return (
    /^(blocks|bloquea|bloqueos)$/i.test(link.type?.name ?? "") ||
    /^(blocks|bloquea)$/i.test(link.type?.outward ?? "")
  );
}
export async function recentBlocker(value: unknown, cloudId?: string) {
  const project = issueKey(value).split("-")[0];
  const jql =
    'project = "' +
    project +
    '" AND issueLinkType = "Blocks" ORDER BY updated DESC';
  const res = await api
    .asUser()
    .requestJira(
      route`/rest/api/3/search/jql?jql=${jql}&fields=issuelinks&maxResults=25`,
    );
  if (!res.ok)
    return {
      message:
        "Cannot search for blocking links in " +
        project +
        ". Check link type names and access.",
    };
  const { issues } = await res.json();
  const hit = issues.find(
    (i: any) =>
      i.key.startsWith(project + "-") &&
      i.fields?.issuelinks?.some(
        (link: any) =>
          blocking(link) && (link.outwardIssue?.key || link.inwardIssue?.key),
      ),
  );
  if (!hit)
    return {
      message:
        "No visible blocking links among the latest matches in " +
        project +
        ".",
    };
  return { issue: hit.key, ...(await dependencies(hit.key, cloudId)) };
}
export async function dependencies(value: unknown, cloudId?: string) {
  const key = issueKey(value);
  const jira = await api
    .asUser()
    .requestJira(route`/rest/api/3/issue/${key}?fields=project,issuelinks`);
  if (!jira.ok) throw Error("Issue unavailable");
  const { id, fields } = await jira.json();
  if (!/^\d+$/.test(id)) throw Error("Invalid issue identifier");
  const fallback = (reason: string) => {
    const items: string[] = [];
    for (const link of fields?.issuelinks ?? []) {
      if (!blocking(link)) continue;
      const other = link.outwardIssue || link.inwardIssue;
      if (other?.key)
        items.push(
          (link.outwardIssue ? "Blocks " : "Blocked by ") +
            other.key +
            " · " +
            (other.fields?.summary || ""),
        );
    }
    return {
      source: "Jira",
      reason,
      items: items.slice(0, 8),
      available: Array.isArray(fields?.issuelinks),
    };
  };
  if (!cloudId) return fallback("site context missing");
  try {
    const ari = "ari:cloud:jira:" + cloudId + ":issue/" + id;
    // Some preview schemas expose different work-item display fields.
    for (const field of ["summary", "title", "id"]) {
      const query =
        "query RelayMind_dependencies($workItemAri: ID!) { jiraWorkItemHierarchy(id: $workItemAri, kinds: [BLOCKS, BLOCKED_BY]) { edges { node { ... on JiraWorkItem { " +
        (field === "id" ? "id" : "id " + field) +
        " } } } } }";
      const response = await api
        .asUser()
        .requestTeamworkGraph(
          query,
          { workItemAri: ari },
          "RelayMind_dependencies",
        );
      if (!response.ok) return fallback("HTTP " + response.status);
      const result = await response.json();
      const edges = result.data?.jiraWorkItemHierarchy?.edges;
      if (result.errors?.length || !Array.isArray(edges)) {
        const error = result.errors?.[0];
        const msg = String(error?.message || "");
        if (
          field !== "id" &&
          /unknown field|fieldundefined|cannot query field|not defined|undefined field/i.test(
            msg,
          )
        )
          continue;
        const code = error?.extensions?.code || error?.extensions?.errorType;
        const reason = /scope|permission|forbidden|unauthori/i.test(msg)
          ? "check Graph permissions"
          : /\bari\b|identifier/i.test(msg)
            ? "work item identifier"
            : /not enabled|not available/i.test(msg)
              ? "feature unavailable"
              : /field|validation|argument/i.test(msg)
                ? "schema mismatch"
                : typeof code === "string" && /^[a-zA-Z_]{3,45}$/.test(code)
                  ? code
                  : "query unavailable";
        const scopes = Array.from(
          new Set(msg.match(/read:[a-z0-9:-]{3,65}/g) || []),
        ).slice(0, 4);
        const hint = /organi[sz]ation|orgId/i.test(msg)
          ? "organization context"
          : /not allowed|allowlist|whitelist|not enrolled/i.test(msg)
            ? "app availability"
            : /user lacks|user does not have/i.test(msg)
              ? "viewer access"
              : /not enabled|disabled/i.test(msg)
                ? "disabled"
                : /product access/i.test(msg)
                  ? "product access"
                  : "";
        return fallback(
          [
            reason,
            hint,
            ...scopes,
            typeof code === "string" &&
            /^[a-zA-Z_]{3,45}$/.test(code) &&
            code !== reason
              ? code
              : "",
          ]
            .filter(Boolean)
            .join(" · "),
        );
      }
      const items = edges
        .flatMap((e) => {
          const node = e.node;
          if (!node?.[field]) return [];
          const numeric = String(node.id || "")
            .split("/")
            .pop();
          const link =
            numeric &&
            fields?.issuelinks?.find(
              (l: any) =>
                blocking(l) &&
                String((l.outwardIssue || l.inwardIssue)?.id) === numeric,
            );
          const linked = link && (link.outwardIssue || link.inwardIssue);
          if (linked?.key)
            return [
              (link.outwardIssue ? "Blocks " : "Blocked by ") +
                linked.key +
                " · " +
                (linked.fields?.summary || node[field]),
            ];
          return [
            field === "id" ? "Jira issue " + numeric : String(node[field]),
          ];
        })
        .slice(0, 8);
      if (!items.length && (edges.length || fallback("").items.length))
        return fallback("incomplete results");
      return { source: "Teamwork Graph", reason: "", available: true, items };
    }
    return fallback("schema mismatch");
  } catch {
    return fallback("request unavailable");
  }
}
