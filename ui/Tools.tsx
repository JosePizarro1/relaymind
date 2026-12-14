import React, { useState } from "react";
import { Sparkles, BookOpen, GitFork } from "lucide-react";
import { guideHeadings } from "../src/model";
import type { Plan, Area } from "../src/model";
async function call<T extends object>(
  name: string,
  args: Record<string, unknown>,
) {
  const { invoke } = await import("@forge/bridge");
  const res = await invoke<T>(name, args);
  return "body" in res ? res.body : res;
}
export function Projects() {
  const [items, set] = useState<{ key: string; name: string }[]>([]);
  React.useEffect(() => {
    call<typeof items>("projects", {})
      .then(set)
      .catch(() => set([]));
  }, []);
  return (
    <datalist id="projects">
      {items.map((p) => (
        <option key={p.key} value={p.key}>
          {p.name}
        </option>
      ))}
    </datalist>
  );
}
export function Tools({ issue, area }: { issue: string; area: string }) {
  const [busy, setBusy] = useState(false),
    [message, set] = useState(""),
    [term, search] = useState(area);
  const [pages, results] = useState<{ id: string; title: string }[]>([]),
    [related, links] = useState<string[]>([]);
  async function run(kind: string) {
    setBusy(true);
    links([]);
    results([]);
    set("");
    try {
      if (kind === "coach") {
        const { rovo } = await import("@forge/bridge");
        if (!(await rovo.isEnabled())) throw Error();
        await rovo.open({
          type: "forge",
          agentName: "RelayMind Coach",
          agentKey: "relaymind-coach",
          prompt:
            "Use read-case on " +
            issue +
            ". Compare related completed work in " +
            issue.split("-")[0] +
            " and interview me about this workflow one question at a time. Write a step-by-step operating guide from my answers and offer to save both the answers and the guide with save-interview after I confirm.",
        });
        window.dispatchEvent(new Event("relaymind:interview"));
        set(
          "Confirm saving in Rovo. Open the handover form and refresh your private draft.",
        );
      } else if (kind === "pages") {
        results([]);
        const { items: r, error } = await call<{
          items: typeof pages;
          error: string;
        }>("guides", { term });
        if (error) {
          set(error);
          return;
        }
        results(r);
        set(
          r.length
            ? "Open a candidate to check whether it covers the process."
            : "No visible matches. Check the wording and space access.",
        );
      } else {
        links([]);
        const { items, source, reason, available } = await call<{
          items: string[];
          source: string;
          reason: string;
          available: boolean;
        }>("dependencies", { issue });
        links(items);
        set(
          source +
            " · " +
            issue +
            " · " +
            (!available
              ? "Link data unavailable"
              : items.length
                ? "Blocking relationships"
                : "No visible blocking relationships") +
            (reason ? " (Teamwork Graph: " + reason + ")" : ""),
        );
      }
    } catch {
      set(
        kind === "coach"
          ? "Open RelayMind Coach in Rovo if enabled, or use the manual interview."
          : kind === "pages"
            ? "Confluence search unavailable. Check app connection and page access."
            : "Teamwork Graph unavailable. Check linked work in Jira.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="my-4 rounded-xl border border-indigo-100 bg-indigo-50/40 p-4">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="primary"
          disabled={busy}
          onClick={() => run("coach")}
        >
          <Sparkles size={16} />
          Interview with Rovo
        </button>
        <button
          type="button"
          className="btn"
          disabled={busy}
          onClick={() => run("graph")}
        >
          <GitFork size={16} />
          Dependencies
        </button>
      </div>
      <p>
        Rovo can read visible descriptions, comments and resolutions, starting
        with {issue}.
      </p>
      <div className="flex flex-wrap gap-2 mt-3">
        <input
          aria-label="Confluence topic"
          className="min-w-0 flex-1"
          value={term}
          maxLength={100}
          onChange={(e) => {
            search(e.target.value);
            results([]);
          }}
        />
        <button
          type="button"
          className="btn"
          disabled={busy || !term.trim()}
          onClick={() => run("pages")}
        >
          <BookOpen size={16} />
          Find guides
        </button>
      </div>
      <div role="status" className="mt-2 text-sm">
        {busy ? "Checking access…" : message}
      </div>
      {pages.map((p) => (
        <button
          type="button"
          key={p.id}
          className="block mt-2 text-left text-indigo-700 underline"
          onClick={async () => {
            try {
              await (
                await import("@forge/bridge")
              ).router.open("/wiki/pages/viewpage.action?pageId=" + p.id);
            } catch {
              set("Could not open page " + p.id);
            }
          }}
        >
          {p.title} ↗
        </button>
      ))}
      {related.length > 0 && (
        <ul className="list-disc pl-5 mt-3">
          {related.map((title, i) => (
            <li key={i}>{title}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
export function Practice({
  project,
  area,
  plan,
}: {
  project: string;
  area: Area;
  plan: Plan;
}) {
  const [review, show] = useState(false),
    [busy, setBusy] = useState(false),
    [issue, done] = useState(""),
    [error, set] = useState("");
  async function create() {
    setBusy(true);
    set("");
    try {
      const { invoke } = await import("@forge/bridge");
      const result = await invoke<string>("practice", {
        project,
        id: area.id,
        backup: plan.backup.id,
        answers: plan.answers,
        confirm: true,
      });
      done(typeof result === "string" ? result : result.body);
    } catch (e) {
      set(String(e));
    } finally {
      setBusy(false);
    }
  }
  if (!plan.backup.id)
    return <p>Select a partner before scheduling practice.</p>;
  if (issue)
    return (
      <button
        className="btn"
        onClick={async () => {
          await (
            await import("@forge/bridge")
          ).router.open("/browse/" + encodeURIComponent(issue));
        }}
      >
        Open practice task · {issue} ↗
      </button>
    );
  if (!review)
    return (
      <button className="btn" onClick={() => show(true)}>
        Prepare Jira task
      </button>
    );
  return (
    <aside>
      <strong>Practice handover · {area.area}</strong>
      <p>
        Create a task in {project} assigned to {plan.backup.name}. Jira may
        notify them. The task requests a witnessed run and omits interview
        notes. Creating it does not verify practice.
      </p>
      <div className="flex gap-2 flex-wrap">
        <button disabled={busy} className="primary" onClick={create}>
          {busy ? "Creating…" : "Confirm and create"}
        </button>
        <button disabled={busy} className="btn" onClick={() => show(false)}>
          Cancel
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </aside>
  );
}
import type { Interview } from "../src/model";
export function InterviewInbox({
  area,
  project,
  apply,
}: {
  area: string;
  project: string;
  apply: (answers: string[]) => void;
}) {
  const [record, setRecord] = useState<Interview | null>(null);
  const [state, setState] = useState("Loading…");
  const [expanded, show] = useState(false);
  const request = React.useRef(0);
  const lastSeen = React.useRef<string | undefined>(undefined);
  const [watching, watch] = useState(false);
  const loading = React.useRef(false);
  async function refresh(background = false) {
    if (background && loading.current) return;
    loading.current = true;
    const n = ++request.current;
    if (!background) setState("Loading…");
    try {
      const r = await call<{ record: Interview | null }>("latestInterview", {
        area,
        project,
      });
      if (request.current !== n) return;
      if (background && lastSeen.current === r.record?.savedAt && r.record) {
        setState("");
        setRecord(r.record);
        return;
      }
      if (lastSeen.current !== r.record?.savedAt) {
        show(false);
        if (r.record) watch(false);
      }
      lastSeen.current = r.record?.savedAt;
      setRecord(r.record);
      setState(
        r.record
          ? ""
          : "No saved interview yet. Finish the chat and confirm saving in Rovo.",
      );
    } catch {
      if (request.current === n) {
        setRecord(null);
        setState(
          "Cannot load the interview. Check access to the original issue.",
        );
      }
    } finally {
      if (request.current === n) loading.current = false;
    }
  }
  React.useEffect(() => {
    void refresh();
    const onFocus = () => void refresh();
    const begin = () => watch(true);
    window.addEventListener("relaymind:interview", begin);
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("relaymind:interview", begin);
      request.current++;
      window.removeEventListener("focus", onFocus);
    };
  }, [project, area]);
  React.useEffect(() => {
    if (!watching) return;
    let active = false;
    const timer = window.setInterval(async () => {
      if (active || document.hidden) return;
      active = true;
      try {
        await refresh(true);
      } finally {
        active = false;
      }
    }, 15000);
    const stop = window.setTimeout(() => watch(false), 600000);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(stop);
    };
  }, [watching, project, area]);
  return (
    <aside className="my-4">
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <strong>Private Rovo draft · 30 days</strong>
        <button
          className="btn"
          type="button"
          disabled={state === "Loading…"}
          onClick={() => void refresh()}
        >
          Refresh draft
        </button>
      </div>
      {watching && (
        <p>
          Checking for a new guide every 15 seconds for up to 10 minutes.
          Confirm the private save in Rovo. Your edits stay in place.
        </p>
      )}
      <p role="status">
        {state ||
          (record
            ? record.issue + " · " + new Date(record.savedAt).toLocaleString()
            : "")}
      </p>
      {record && !state && (
        <>
          <button type="button" className="btn" onClick={() => show(!expanded)}>
            {expanded
              ? "Hide draft"
              : record.guide
                ? "Review guide"
                : "Review answers"}
          </button>
          {expanded && (
            <>
              {record.guide && (
                <section className="panel p-4 mt-4">
                  <h3>Operating guide · Rovo draft</h3>
                  <p>
                    Check each instruction against the interview before using
                    it.
                  </p>
                  {record.guide.map((s, i) => (
                    <div key={i} className="mt-4">
                      <strong>{guideHeadings[i]}</strong>
                      <p className="break-words whitespace-pre-wrap">{s}</p>
                    </div>
                  ))}
                </section>
              )}
              <details open={!record.guide} className="my-3">
                <summary className="cursor-pointer font-semibold">
                  Compare interview answers
                </summary>
                {record.answers.map((a, i) => (
                  <p key={i} className="break-words whitespace-pre-wrap">
                    <strong>{["Trigger", "Execution", "Recovery"][i]}</strong>
                    <br />
                    {a}
                  </p>
                ))}
              </details>
              <p>
                Import this draft to replace the form text and clear approval
                and practice evidence in the editor. The saved handover stays
                unchanged until you save.
              </p>
              <button
                type="button"
                className="primary"
                onClick={() => {
                  apply([...(record.guide ?? record.answers)]);
                  show(false);
                  setState("Draft loaded. Review and save the handover below.");
                }}
              >
                {record.guide ? "Use guide in editor" : "Use answers in editor"}
              </button>
            </>
          )}
        </>
      )}
    </aside>
  );
}
