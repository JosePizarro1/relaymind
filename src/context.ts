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
  const available = Array.isArray(fields?.issuelinks);
  const visible = new Map<string, { id: string; label: string }>();
  for (const link of fields?.issuelinks ?? []) {
    if (!blocking(link)) continue;
    const other = link.outwardIssue || link.inwardIssue;
    if (!other?.key) continue;
    const label = (link.outwardIssue ? "Blocks " : "Blocked by ") + other.key;
    visible.set(label, {
      id: String(other.id ?? ""),
      label: label + " · " + (other.fields?.summary || ""),
    });
  }
  const rows = [...visible.values()];
  const items = rows.slice(0, 8).map((r) => r.label);
  const limit = rows.length > 8 ? "showing 8 of " + rows.length : "";
  const result = (source: string, reason: string) => ({
    source,
    reason: [reason, limit].filter(Boolean).join(" · "),
    available,
    items,
  });
  if (!available || !cloudId)
    return result(
      "Jira",
      available ? "site context missing" : "link data unavailable",
    );
  const prefix = "ari:cloud:jira:" + cloudId + ":issue/";
  const ari = prefix + id;
  // Graph identifies related issues. Jira supplies the current link type and direction.
  const matches = new Set<string>();
  const errors = new Set<string>();
  async function lookup(root: string, kinds: string) {
    const ids = new Set<string>();
    try {
      const query =
        "query RelayMind_dependencies($workItemAri: ID!) { jiraWorkItemHierarchy(id: $workItemAri, kinds: [" +
        kinds +
        "]) { edges { node { ... on JiraWorkItem { id } } } } }";
      const response = await api
        .asUser()
        .requestTeamworkGraph(
          query,
          { workItemAri: root },
          "RelayMind_dependencies",
        );
      if (!response.ok) {
        errors.add("HTTP " + response.status);
        return ids;
      }
      const data = await response.json();
      const edges = data.data?.jiraWorkItemHierarchy?.edges;
      if (data.errors?.length || !Array.isArray(edges)) {
        const error = data.errors?.[0];
        const msg = String(error?.message || "");
        const code = error?.extensions?.code || error?.extensions?.errorType;
        errors.add(
          /scope|permission|forbidden|unauthori/i.test(msg)
            ? "check Graph permissions"
            : /field|validation|argument/i.test(msg)
              ? "schema mismatch"
              : typeof code === "string" && /^[a-zA-Z_]{3,45}$/.test(code)
                ? code
                : "query unavailable",
        );
      }
      if (Array.isArray(edges))
        for (const edge of edges) {
          const raw = String(edge?.node?.id ?? "");
          const numeric = raw.startsWith(prefix)
            ? raw.slice(prefix.length)
            : raw;
          if (/^[1-9]\d*$/.test(numeric)) ids.add(numeric);
        }
    } catch {
      errors.add("request unavailable");
    }
    return ids;
  }
  const direct = await lookup(ari, "BLOCKS, BLOCKED_BY");
  const targets = [
    ...new Set(rows.map((r) => r.id).filter((v) => /^[1-9]\d*$/.test(v))),
  ];
  for (const target of targets) if (direct.has(target)) matches.add(target);
  if (!rows.length) {
    if (errors.size || direct.size)
      return result(
        "Jira",
        [...errors].join(", ") || "unmatched Graph results",
      );
    return result("Teamwork Graph", "");
  }
  // Check generic edges only against Jira-confirmed blockers, never infer direction from LINKED.
  let generic = 0;
  if (!errors.size && matches.size < targets.length) {
    const linked = await lookup(ari, "LINKED");
    for (const target of targets)
      if (!matches.has(target) && linked.has(target)) {
        matches.add(target);
        generic++;
      }
  }
  // Limit reverse checks to two visible neighbors, including when only one side is indexed.
  if (!errors.size)
    await Promise.all(
      targets
        .filter((t) => !matches.has(t))
        .slice(0, 2)
        .map(async (target) => {
          const reverse = await lookup(
            prefix + target,
            "BLOCKS, BLOCKED_BY, LINKED",
          );
          if (reverse.has(String(id))) {
            matches.add(target);
            generic++;
          }
        }),
    );
  const count = rows.filter((r) => matches.has(r.id)).length;
  if (count === rows.length && !generic && !errors.size)
    return result("Teamwork Graph", "");
  // Reading an endpoint does not confirm its edge. Enrich one unresolved
  // pair with its status, keeping Jira as the source of that dependency.
  let endpoints = "";
  const missing = targets.find((t) => !matches.has(t));
  if (missing && (!errors.size || errors.has("query unavailable"))) {
    const check = async (numeric: string) => {
      try {
        const response = await api
          .asUser()
          .requestTeamworkGraph(
            "query RelayMind_item($workItemAri: ID!) { jiraWorkItem(id: $workItemAri) { id status { name } } }",
            { workItemAri: prefix + numeric },
            "RelayMind_item",
          );
        if (!response.ok) return;
        const data = await response.json();
        const item = data.data?.jiraWorkItem;
        if (!item) return data.errors?.length ? undefined : null;
        if (item.id === prefix + numeric || String(item.id) === numeric)
          return {
            status:
              typeof item.status?.name === "string"
                ? item.status.name.slice(0, 80)
                : "",
          };
      } catch {
        return;
      }
    };
    const [root, neighbor] = await Promise.all([
      check(String(id)),
      check(missing),
    ]);
    const describe = (item: typeof root) =>
      item ? "visible" : item === null ? "not returned" : "unavailable";
    endpoints =
      "case " + describe(root) + ", linked case " + describe(neighbor);
    if (neighbor?.status)
      rows.slice(0, 8).forEach((r, i) => {
        if (r.id === missing) items[i] += " · Graph status: " + neighbor.status;
      });
  }
  const coverage =
    count + "/" + rows.length + " links matched · direction from Jira";
  return result(
    count ? "Teamwork Graph + Jira" : "Jira",
    [count || !errors.size ? coverage : "", endpoints, ...errors]
      .filter(Boolean)
      .join(" · "),
  );
}
