// Included only in JIRA-PREVIEW.html, never in the Forge resource.
import { sample } from "../ui/sample";
import { group, risk } from "../src/model";
const mode = window.name;
const key = "relaymind.preview.v1";
export const view = {
  getContext: async () => ({
    moduleKey:
      mode === "issue"
        ? "relaymind-ticket"
        : mode === "project"
          ? "relaymind-project"
          : "relaymind-home",
    extension: {
      project: mode === "global" ? undefined : { key: "OPS" },
      issue: { key: "OPS-311" },
    },
  }),
};
export async function invoke(action: string, payload: any) {
  const plans = JSON.parse(localStorage.getItem(key) || "{}");
  if (action === "ticket") {
    const a = group(sample)[0];
    return {
      area: a.area,
      assigned: a.assigned,
      score: risk(a, plans[a.id]),
      lead: a.lead?.name,
      keys: a.items.slice(1, 4).map((t) => t.key),
    };
  }
  if (payload.project !== "OPS") throw Error("Use OPS in this simulation.");
  if (action === "scan") return { tickets: sample, plans };
  if (action === "save") {
    plans[payload.id] = payload.plan;
    localStorage.setItem(key, JSON.stringify(plans));
    return true;
  }
  throw Error("Offline preview. Publication requires Confluence.");
}
export const router = {
  open: async (path: string) => {
    const issue = sample.find((t) => path === "/browse/" + t.key);
    if (issue)
      window.alert(issue.key + " · " + issue.summary + " (simulation)");
  },
};
