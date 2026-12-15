import React, { useState } from "react";
import { Sparkles, BookOpen, GitFork } from "lucide-react";
import { guideHeadings } from "../src/model";
import type { Plan, Area } from "../src/model";
export async function call<T extends object>(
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
type Relation = {
  key: string;
  direction: string;
  summary: string;
  status: string;
  graph: string | null;
};
type Report = {
  issue: string;
  relations: Relation[];
  total: number;
  reason: string;
};
export function Tools({ issue, area }: { issue: string; area: string }) {
  const [busy, setBusy] = useState(false),
    [message, set] = useState(""),
    [term, search] = useState(area);
  const [pages, results] = useState<{ id: string; title: string }[]>([]),
    [report, show] = useState<Report | null>(null);
  const [trail, navigate] = useState<string[]>([]);
  async function run(kind: string, path: string[] = []) {
    setBusy(true);
    show(null);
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
        const focus = path.at(-1) || issue;
        const {
          relations,
          total,
          reason,
          available,
          issue: found,
          message: notice,
        } = await call<{
          issue?: string;
          message?: string;
          relations: Relation[];
          total: number;
          reason: string;
          available: boolean;
        }>(kind === "recent" ? "recentBlocker" : "dependencies", {
          issue: focus,
        });
        if (notice) {
          set(notice);
          return;
        }
        const current = found || focus;
        navigate(path.length ? path : [current]);
        show({ issue: current, relations, total, reason });
        set(
          !available
            ? "Jira link data unavailable"
            : total
              ? ""
              : "No visible blocking relationships for " + current,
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
        <button
          type="button"
          disabled={busy}
          className="btn"
          onClick={() => run("recent")}
        >
          Latest linked case · {issue.split("-")[0]}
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
      {report && (
        <section
          aria-label="Dependency review"
          className="mt-3 rounded-xl border border-indigo-100 bg-white p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong>Dependencies · {report.issue}</strong>
            {trail.length > 1 && (
              <button
                type="button"
                className="btn"
                onClick={() => run("graph", trail.slice(0, -1))}
              >
                Back to {trail.at(-2)}
              </button>
            )}
          </div>
          {report.total > 0 && (
            <p className="mt-1 text-xs">
              Jira supplies direction and status. Teamwork Graph checks each
              link. Showing {report.relations.length} of {report.total}.
            </p>
          )}
          {["Blocked by", "Blocks"].map((direction) => {
            const list = report.relations.filter(
              (r) => r.direction === direction,
            );
            if (!list.length) return null;
            return (
              <div key={direction} className="mt-4">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  {direction === "Blocks"
                    ? "Work this case blocks"
                    : "Work blocking this case"}
                </h4>
                <ul className="divide-y divide-slate-100">
                  {list.map((r) => (
                    <li
                      key={r.key}
                      className="py-3 flex flex-wrap items-center gap-3"
                    >
                      <div className="min-w-0 flex-1 basis-48 break-words">
                        <button
                          type="button"
                          className="font-semibold text-indigo-700 underline"
                          onClick={async () => {
                            try {
                              await (
                                await import("@forge/bridge")
                              ).router.open(
                                "/browse/" + encodeURIComponent(r.key),
                              );
                            } catch {
                              set("Could not open " + r.key);
                            }
                          }}
                        >
                          {r.key} ↗
                        </button>
                        {r.status && (
                          <span className="ml-2 inline-block rounded bg-slate-100 px-2 text-xs text-slate-700">
                            {r.status}
                          </span>
                        )}
                        <div>{r.summary}</div>
                        <small>
                          {r.graph
                            ? "Teamwork Graph · " + r.graph
                            : "Jira · Link unconfirmed by Graph"}
                        </small>
                      </div>
                      {!trail.includes(r.key) && trail.length < 6 && (
                        <button
                          type="button"
                          className="btn"
                          onClick={() => run("graph", [...trail, r.key])}
                        >
                          Explore {r.key}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
          {report.reason && (
            <details className="text-xs text-slate-600 mt-2">
              <summary className="cursor-pointer">
                Teamwork Graph details
              </summary>
              <p className="mt-2">{report.reason}</p>
            </details>
          )}
        </section>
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
                  <ConfluenceDraft
                    project={project}
                    area={area}
                    record={record}
                    key={record.savedAt}
                  />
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
export function SpacePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (id: string) => void;
}) {
  const [hint, notify] = useState("Loading Confluence spaces…");
  const [spaces, set] = useState<{ name: string; id: string; key: string }[]>(
    [],
  );
  React.useEffect(() => {
    call<{ items: typeof spaces }>("spaces", {})
      .then((r) => {
        set(r.items);
        notify(
          r.items.length ? "" : "No visible spaces. Check Confluence access.",
        );
      })
      .catch(() =>
        notify(
          "Space directory unavailable. Check the Confluence connection or enter a space ID.",
        ),
      );
  }, []);
  return (
    <>
      {hint && <p role="status">{hint}</p>}
      {spaces.length > 0 && (
        <label>
          Confluence destination
          <select
            className="w-full"
            value={spaces.some((s) => s.id === value) ? value : ""}
            onChange={(e) => onChange(e.target.value)}
          >
            <option value="">Choose a space</option>
            {spaces.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.key})
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Confluence space ID
        <input
          className="w-full"
          placeholder="Numeric space ID"
          value={value}
          onChange={(e) => onChange(e.target.value.trim())}
        />
      </label>
    </>
  );
}
export function PageLink({
  id,
  draft = false,
}: {
  id: string;
  draft?: boolean;
}) {
  const [failed, set] = useState(false);
  return (
    <button
      className="btn"
      type="button"
      onClick={async () => {
        try {
          await (
            await import("@forge/bridge")
          ).router.open(
            draft
              ? "/wiki/pages/resumedraft.action?draftId=" + id
              : "/wiki/pages/viewpage.action?pageId=" + id,
          );
        } catch {
          set(true);
        }
      }}
    >
      {failed
        ? "Open Confluence manually"
        : draft
          ? "Open Confluence draft"
          : "Open published page"}{" "}
      · {id} ↗
    </button>
  );
}
function ConfluenceDraft({
  project,
  area,
  record,
}: {
  project: string;
  area: string;
  record: Interview;
}) {
  const [show, toggle] = useState(false),
    [space, choose] = useState(""),
    [page, created] = useState(""),
    [message, set] = useState(""),
    [busy, wait] = useState(false);
  async function send() {
    wait(true);
    set("");
    try {
      const { invoke } = await import("@forge/bridge");
      const result = await invoke<string>("createDraft", {
        project,
        area,
        spaceId: space,
        guide: record.guide,
        savedAt: record.savedAt,
        confirm: true,
      });
      created(typeof result === "string" ? result : result.body);
    } catch (e) {
      set(
        "Unable to confirm creation. Check your Confluence drafts before retrying. " +
          String(e),
      );
    } finally {
      wait(false);
    }
  }
  if (page) return <PageLink id={page} draft />;
  if (!show)
    return (
      <button type="button" className="btn mt-3" onClick={() => toggle(true)}>
        Prepare Confluence draft
      </button>
    );
  return (
    <section className="mt-3">
      <strong>RelayMind · Draft · {record.issue}</strong>
      <p>
        Create an unpublished copy of the three guide sections above. Interview
        notes stay in RelayMind. The Confluence copy has its own retention.
        Publishing a saved handover creates a separate page.
      </p>
      <SpacePicker value={space} onChange={choose} />
      <button
        type="button"
        className="primary"
        disabled={busy || !/^\d{1,20}$/.test(space)}
        onClick={send}
      >
        Create unpublished draft
      </button>
      <button
        type="button"
        className="btn"
        disabled={busy}
        onClick={() => toggle(false)}
      >
        Cancel
      </button>
      {message && <p role="alert">{message}</p>}
    </section>
  );
}
