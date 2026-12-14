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
      if (
        !/^(blocks|bloquea|bloqueos)$/i.test(link.type?.name ?? "") &&
        !/^(blocks|bloquea)$/i.test(link.type?.outward ?? "")
      )
        continue;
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
    const query =
      "query RelayMind_dependencies($workItemAri: ID!) { jiraWorkItemHierarchy(id: $workItemAri, kinds: [BLOCKS, BLOCKED_BY]) { edges { node { ... on JiraWorkItem { id summary } } } } }";
    const response = await api
      .asUser()
      .requestTeamworkGraph(
        query,
        { workItemAri: "ari:cloud:jira/" + cloudId + "/issue/" + id },
        "RelayMind_dependencies",
      );
    if (!response.ok) return fallback("HTTP " + response.status);
    const result = await response.json();
    const edges = result.data?.jiraWorkItemHierarchy?.edges;
    if (result.errors?.length || !Array.isArray(edges)) {
      const code = result.errors?.[0]?.extensions?.code;
      return fallback(
        typeof code === "string" && /^[A-Z_]{3,45}$/.test(code)
          ? code
          : "query unavailable",
      );
    }
    const items = edges
      .flatMap((e) => (e.node?.summary ? [String(e.node.summary)] : []))
      .slice(0, 8);
    if (!items.length && (edges.length || fallback("").items.length))
      return fallback("incomplete results");
    return { source: "Teamwork Graph", reason: "", available: true, items };
  } catch {
    return fallback("request unavailable");
  }
}
