import { Monitor } from "./Monitor";
import { call } from "./Tools";
import { Knowledge } from "./Knowledge";
import { Coverage } from "./Coverage";
import { SpacePicker, PageLink } from "./Tools";
import { InterviewInbox, Tools, Practice, Projects } from "./Tools";
import { hasRunEvidence } from "../src/model";
import { Drill } from "./Drill";
import { guidePage, guideHeadings, guideText } from "../src/model";
import { breakdown } from "../src/model";
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Download,
  FlaskConical,
  Layers,
  Network,
  Orbit,
  Search,
  ShieldCheck,
  TriangleAlert,
  Users,
  Workflow,
  X,
  Info,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import {
  Area,
  Person,
  Plan,
  Plans,
  Ticket,
  group,
  risk,
  confirmed,
  level,
  documentText,
  questions,
  validDraft,
  projectKey,
} from "../src/model";
const tabs = ["Overview", "Knowledge map", "What if", "Handovers"];
const icons = [Layers, Network, FlaskConical, BookOpen];
function Avatar({ p }: { p: Person }) {
  return (
    <span
      className="avatar"
      style={{
        background: ["#dbdcff", "#c9f1ea", "#ffe4bd", "#f6d6ea", "#cee7fc"][
          p.name.length % 5
        ],
      }}
    >
      {p.name
        .split(" ")
        .map((x) => x[0])
        .slice(0, 2)
        .join("")}
    </span>
  );
}
function caseCount(a: Area, id: string) {
  return a.ranked.find((r) => r.person.id === id)?.count ?? 0;
}
function score(a: Area, p?: Plan) {
  const n = risk(a, p);
  return (
    <span className={"pill " + level(n)}>
      {n === null && a.assigned ? "Limited" : level(n)} {n ?? "—"}
    </span>
  );
}
function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  const el = document.createElement("a");
  el.href = url;
  el.download = name;
  el.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
function Contours() {
  return (
    <svg
      className="contours"
      aria-hidden="true"
      viewBox="0 0 800 320"
      preserveAspectRatio="none"
    >
      {Array.from({ length: 32 }, (_, i) => (
        <path
          key={i}
          d={`M -10 ${245 + i * 5} C 275 ${460 - i * 4}, 305 ${-125 + i * 12}, 585 ${100 + i * 6} S 795 ${100 - i * 7}, 860 ${-35 + i * 6}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
        />
      ))}
    </svg>
  );
}
function App({ initial = "" }: { initial?: string }) {
  const [welcome, setWelcome] = useState(true);
  React.useEffect(() => {
    void start();
    async function start() {
      setBusy(true);
      let projects: string[] = [];
      try {
        projects = (await call<{ projects: string[] }>("watches", {})).projects;
        setWatched(projects);
      } catch {
        setMsg("Monitoring preferences unavailable. You can still scan Jira.");
      }
      if (initial) await scan(initial);
      else
        for (const key of projects) {
          if (await scan(key)) break;
        }
      setBusy(false);
      loaded(true);
    }
  }, []);

  const [initialized, loaded] = useState(false);
  const [watched, setWatched] = useState<string[]>([]);
  const [revision, revise] = useState(0);
  async function watch(key: string, enabled: boolean) {
    setBusy(true);
    setMsg("");
    try {
      const data = await call<{ projects: string[] }>("watch", {
        project: key,
        enabled,
      });
      setWatched(data.projects);
    } catch {
      setMsg(
        "Monitoring could not be updated. Check project access and the five-project limit.",
      );
    } finally {
      setBusy(false);
    }
  }
  const [published, pageCreated] = useState("");
  const [publish, setPublish] = useState(false),
    [space, setSpace] = useState("");
  const [tickets, setTickets] = useState<Ticket[]>([]),
    [plans, setPlans] = useState<Plans>({});
  const [project, setProject] = useState(""),
    [query, setQuery] = useState(initial),
    [filter, setFilter] = useState(""),
    [term, setTerm] = useState("");
  const [page, setPage] = useState(0),
    [chosen, setChosen] = useState(""),
    [focus, setFocus] = useState(""),
    [draft, setDraft] = useState<Plan>(),
    [info, setInfo] = useState(false),
    [busy, setBusy] = useState(false),
    [msg, setMsg] = useState("");
  const areas = group(tickets),
    a = areas.find((x) => x.id === chosen),
    people = Array.from(
      new Map(
        areas.flatMap((x) => x.ranked.map((r) => [r.person.id, r.person])),
      ).values(),
    );
  const person = people.find((p) => p.id === focus) || people[0];
  const ready = areas.filter((x) => confirmed(x, plans[x.id])).length;
  const critical = areas.filter((x) => (risk(x, plans[x.id]) || 0) >= 75);
  const [second, setSecond] = useState("");
  const partner =
    page === 2
      ? people.find((p) => p.id === second && p.id !== person?.id)
      : undefined;
  function go(i: number) {
    setPublish(false);
    pageCreated("");
    setSpace("");
    setPage(i);
    setSecond("");
    setChosen("");
    setDraft(undefined);
    setTerm("");
    setFilter("");
    setMsg("");
    window.scrollTo(0, 0);
  }
  function open(x: Area) {
    setPublish(false);
    pageCreated("");
    setSpace("");
    setChosen(x.id);
    setDraft(undefined);
    setMsg("");
    window.scrollTo(0, 0);
  }
  async function scan(key = query, alertId?: string) {
    setBusy(true);
    setMsg("");
    try {
      const id = projectKey(key.trim().toUpperCase());
      const { invoke } = await import("@forge/bridge");
      const response = await invoke<{ tickets: Ticket[]; plans: Plans }>(
        "scan",
        { project: id },
      );
      const data = "body" in response ? response.body : response;
      if (!data.tickets.length)
        throw Error("No visible completed tickets. Try a different project.");
      setWelcome(false);
      setProject(id);
      setQuery(id);
      revise((n) => n + 1);
      setTickets(data.tickets);
      setPlans(data.plans);
      setFocus("");
      go(0);
      if (alertId) {
        const item = group(data.tickets).find((x) => x.id === alertId);
        if (item) open(item);
        else setMsg("This assignment changed. Check the latest overview.");
      }
      return true;
    } catch (e) {
      setMsg(String(e));
    } finally {
      setBusy(false);
    }
  }
  async function postGuide() {
    if (!a || busy || !saved?.approved) return;
    setBusy(true);
    try {
      const res = await (
        await import("@forge/bridge")
      ).invoke<string>("publish", {
        id: a.id,
        project,
        spaceId: space.trim(),
        confirm: true,
        title: guidePage(space.trim(), a, saved).title,
        answers: saved.answers,
      });
      pageCreated(typeof res === "string" ? res : res.body);
      setMsg(
        "Published Confluence page " +
          (typeof res === "string" ? res : res.body),
      );
      setPublish(false);
    } catch (e) {
      setMsg(
        "Unable to confirm publication. Check the space before retrying. " +
          String(e),
      );
    } finally {
      setBusy(false);
      window.scrollTo(0, 0);
    }
  }
  function start(x: Area) {
    open(x);
    setDraft(
      plans[x.id] || {
        backup: { id: "", name: "" },
        answers: ["", "", ""],
        approved: false,
        verified: false,
        proof: "",
      },
    );
  }
  async function save(p: Plan) {
    if (!a || busy) return;
    setBusy(true);
    try {
      const next = { ...plans, [a.id]: p };
      await (
        await import("@forge/bridge")
      ).invoke("save", { project, id: a.id, plan: p });
      setPlans(next);
      setDraft(undefined);
      setFocus(a.lead?.id || "");
      window.scrollTo(0, 0);
      setMsg(
        confirmed(a, p)
          ? "Practice recorded. Risk recalculated."
          : "Handover saved.",
      );
    } catch (e) {
      setMsg("Could not save. " + String(e));
    } finally {
      setBusy(false);
    }
  }
  function selectPerson(id: string) {
    go(2);
    setFocus(id);
  }
  function rows(list: Area[]) {
    return (
      <div className="panel overflow-x-auto">
        <table>
          <thead>
            <tr>
              <th>Process</th>
              <th>Most assigned</th>
              <th>Share</th>
              <th>Risk</th>
              <th>Handover</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.map((x) => (
              <tr key={x.id} onClick={() => open(x)}>
                <td>
                  <button className="font-semibold text-left">{x.area}</button>
                  <small>{x.items.length} tickets</small>
                </td>
                <td>
                  {x.lead ? (
                    <span className="flex items-center gap-2">
                      <Avatar p={x.lead} />
                      {x.lead.name}
                    </span>
                  ) : (
                    "Unassigned"
                  )}
                </td>
                <td>
                  <div className="flex items-center gap-2">
                    <span className="bar">
                      <i style={{ width: 100 * x.share + "%" }} />
                    </span>
                    {x.assigned ? Math.round(x.share * 100) + "%" : "—"}
                  </div>
                </td>
                <td>{score(x, plans[x.id])}</td>
                <td>
                  {confirmed(x, plans[x.id])
                    ? "✓ Practiced"
                    : plans[x.id]?.approved
                      ? "Drill pending"
                      : plans[x.id]
                        ? "In progress"
                        : "Not started"}
                </td>
                <td>
                  <ChevronRight size={16} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && (
          <p className="p-6" role="status">
            {page === 3
              ? "Your saved guides will appear here. Choose a process to start a handover."
              : "No matches. Try another filter."}
          </p>
        )}
      </div>
    );
  }
  if (!initialized)
    return (
      <main className="wrap">
        <p role="status" className="panel p-5">
          Opening your Jira workspace…
        </p>
      </main>
    );
  const monitor = watched.length > 0 && !draft && !a && (
    <Monitor
      projects={watched}
      revision={revision}
      busy={busy}
      active={project}
      select={scan}
      stop={(p) => watch(p, false)}
    />
  );
  if (welcome)
    return (
      <main className="wrap">
        {monitor}
        <div className="panel launch">
          <div className="launch-intro">
            <Contours />
            <div className="flex items-center gap-3 mb-6">
              <span className="logo">
                <Orbit size={24} />
              </span>
              <strong>RelayMind for Jira</strong>
            </div>
            <h1>Who can step in?</h1>
            <p>
              Spot work that depends on one person and prepare a teammate to
              take over.
            </p>
            <ol className="launch-steps">
              <li>
                <Workflow size={18} /> Find concentrated assignments
              </li>
              <li>
                <Sparkles size={18} /> Interview the owner with Rovo
              </li>
              <li>
                <ShieldCheck size={18} /> Review the guide and practice
              </li>
            </ol>
          </div>
          <div className="launch-form">
            <span className="eyebrow">Jira Cloud</span>
            <h2>Choose a project</h2>
            <p>
              Review up to 100 recently updated, completed tickets you can
              access.
            </p>
            <Projects />
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void scan();
              }}
            >
              <label>
                Project key
                <input
                  className="block mt-2 w-full"
                  list="projects"
                  placeholder="Type a key or select a project"
                  required
                  disabled={busy}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <div className="flex flex-wrap gap-3">
                <button disabled={busy} className="primary">
                  {busy ? "Scanning Jira…" : "Scan Jira"}
                  <ArrowRight size={16} />
                </button>
              </div>
            </form>
            {msg && <p role="alert">{msg}</p>}
          </div>
        </div>
      </main>
    );
  const saved = a && plans[a.id];
  const leadStat = areas.filter((x) => x.ranked.length === 1).length;
  const selected = [...areas].sort(
    (x, y) => (risk(y, plans[y.id]) ?? -1) - (risk(x, plans[x.id]) ?? -1),
  )[0];
  return (
    <>
      <header className="mast">
        <div className="wrap flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2 text-xl font-bold tracking-tight">
            <span className="logo">
              <Orbit size={23} />
            </span>
            RelayMind
          </div>
          <nav aria-label="RelayMind views">
            {tabs.map((t, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={t}
                  aria-current={page === i ? "page" : undefined}
                  className={page === i ? "on" : ""}
                  onClick={() => go(i)}
                >
                  <Icon size={16} />
                  {t}
                </button>
              );
            })}
          </nav>
          <button className="btn" onClick={() => setInfo(true)}>
            <Info size={16} />
            How it works
          </button>
        </div>
      </header>
      <main className="wrap workspace">
        <div className="project-strip flex flex-wrap gap-3 items-center mb-6">
          <span className="eyebrow">
            <span className="dot" /> JIRA · {project}
          </span>
          <span className="muted">{tickets.length} completed tickets</span>
          <Projects />
          <form
            className="flex gap-2 flex-wrap"
            onSubmit={(e) => {
              e.preventDefault();
              scan();
            }}
          >
            <input
              list="projects"
              aria-label="Project key"
              value={query}
              placeholder="Project key"
              onChange={(e) => setQuery(e.target.value)}
            />
            <button className="btn" disabled={busy}>
              <RefreshCw size={15} />
              {busy
                ? "Loading…"
                : query.trim().toUpperCase() === project
                  ? "Refresh"
                  : "Scan Jira"}
            </button>
          </form>
          {!watched.includes(project) && (
            <button
              className="btn"
              disabled={busy || watched.length >= 5}
              title={
                watched.length >= 5
                  ? "Stop monitoring a project to add another"
                  : "Check this project automatically and show alerts in RelayMind"
              }
              onClick={() => watch(project, true)}
            >
              <Activity size={15} /> Monitor {project}
            </button>
          )}
        </div>
        {page !== 0 && monitor}
        {msg && (
          <div role="status" className="panel p-4 mb-4">
            {msg}
            {published && msg.startsWith("Published Confluence") && (
              <PageLink id={published} />
            )}
          </div>
        )}
        {a ? (
          <>
            <button
              className="muted flex gap-2 items-center mb-4"
              onClick={() => (draft ? setDraft(undefined) : go(page))}
            >
              <ArrowLeft size={16} /> Back to {draft ? "process" : tabs[page]}
            </button>
            <div className="chapter">
              <Contours />
              <div>
                <span className="eyebrow">
                  {draft ? "Guide editor" : "Process evidence"}
                </span>
                <h1>{a.area}</h1>
              </div>
              {score(a, saved)}
            </div>
            {draft ? (
              <section className="panel p-6 mt-5 form">
                <h2>Handover interview</h2>
                <Tools key={a.id} area={a.area} issue={a.items[0].key} />
                <InterviewInbox
                  key={a.id}
                  area={a.area}
                  project={project}
                  apply={(answers) =>
                    setDraft({
                      ...draft,
                      answers,
                      approved: false,
                      verified: false,
                      proof: "",
                      documentation: "unknown",
                    })
                  }
                />
                <label>
                  Documentation review
                  <select
                    value={draft.documentation ?? "unknown"}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        documentation: e.target.value as Plan["documentation"],
                      })
                    }
                  >
                    <option value="unknown">Unverified</option>
                    <option value="covered">Usable guide verified</option>
                    <option value="missing">Gap confirmed with the team</option>
                  </select>
                </label>
                <p>
                  Ask {a.lead?.name} to explain this process. Keep credentials
                  and personal details out of the notes.
                </p>
                <label>
                  Practice partner
                  <select
                    value={draft.backup.id}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        backup: people.find((p) => p.id === e.target.value) ?? {
                          id: "",
                          name: "",
                        },
                        verified: false,
                        proof: "",
                        approved: false,
                      })
                    }
                  >
                    <option value="">Choose a teammate</option>
                    {draft.backup.id &&
                      !people.some((p) => p.id === draft.backup.id) && (
                        <option value={draft.backup.id}>
                          {draft.backup.name || "No alternative assignee"}
                        </option>
                      )}
                    {people
                      .filter((p) => p.id !== a.lead?.id)
                      .sort(
                        (l, r) =>
                          caseCount(a, r.id) - caseCount(a, l.id) ||
                          l.name.localeCompare(r.name),
                      )
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} · {caseCount(a, p.id)} in this group
                        </option>
                      ))}
                  </select>
                </label>
                <p>
                  Counts reflect completed assignments in this group. Confirm
                  skills with the partner before scheduling a run.
                </p>
                {questions.map((q, i) => (
                  <label key={q}>
                    {i + 1}. {q}
                    <textarea
                      maxLength={1400}
                      placeholder="At least 12 characters"
                      value={draft.answers[i]}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          answers: draft.answers.map((v, j) =>
                            i === j ? e.target.value : v,
                          ),
                          approved: false,
                          verified: false,
                          proof: "",
                        })
                      }
                    />
                  </label>
                ))}
                <label>
                  <input
                    type="checkbox"
                    disabled={!validDraft(draft)}
                    checked={draft.approved}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        approved: e.target.checked,
                        verified: false,
                      })
                    }
                  />{" "}
                  I reviewed the instructions with the process owner.
                </label>
                {draft.approved && (
                  <>
                    {draft.proof.length < 1050 && (
                      <Drill
                        plan={draft}
                        area={a.area}
                        record={(text) =>
                          setDraft({
                            ...draft,
                            verified: false,
                            proof: [text, draft.proof]
                              .filter(Boolean)
                              .join("\n"),
                          })
                        }
                      />
                    )}
                    <label>
                      Practice evidence · Ask {draft.backup.name} to repeat the
                      process without guidance.
                      <textarea
                        maxLength={1200}
                        value={draft.proof}
                        placeholder="Record the scenario, observable result and ticket reference"
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            proof: e.target.value,
                            verified: false,
                          })
                        }
                      />
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={draft.verified}
                        disabled={
                          !draft.backup.id || !hasRunEvidence(draft.proof)
                        }
                        onChange={(e) =>
                          setDraft({ ...draft, verified: e.target.checked })
                        }
                      />{" "}
                      I witnessed a successful independent run.
                    </label>
                  </>
                )}
                <div className="flex gap-3 mt-6 items-center">
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => save(draft)}
                  >
                    Save handover
                  </button>
                  Projected risk {risk(a, draft) ?? "· insufficient evidence"}
                </div>
              </section>
            ) : (
              <div className="grid lg:grid-cols-2 gap-5 mt-6">
                <section className="panel p-6">
                  <h2>Why this score?</h2>
                  {a.assigned > 0 ? (
                    <div className="mt-4 mb-6">
                      {breakdown(a, saved).map(({ label, value, weight }) => (
                        <div
                          className="flex justify-between py-2 border-b border-slate-100"
                          key={label}
                        >
                          <span>{label}</span>
                          <b className="text-indigo-700">
                            {value === null
                              ? "Unverified"
                              : value + " / " + weight}
                          </b>
                        </div>
                      ))}
                      <p>
                        Unverified factors add no points. The index may
                        underestimate exposure.
                      </p>
                    </div>
                  ) : (
                    <p>Unassigned tickets cannot establish coverage.</p>
                  )}
                  {a.assigned < 10 && (
                    <aside className="mb-4">
                      {a.assigned < 5
                        ? "At least five assigned tickets are needed to score this process."
                        : "Limited sample. Scores are capped at 74 until ten assigned tickets."}
                    </aside>
                  )}
                  <h2>Assignment evidence</h2>
                  {a.ranked[1] ? (
                    <aside className="mt-3">
                      Ask {a.ranked[1].person.name} about coverage. They were
                      assigned {a.ranked[1].count} of these tickets. Verify
                      experience before choosing a partner.
                    </aside>
                  ) : (
                    <p>
                      No second assignee is visible in this group. Ask the team
                      who can practice.
                    </p>
                  )}
                  <p>
                    {a.assigned} assigned of {a.items.length} tickets.
                    Assignment alone cannot establish expertise.
                  </p>
                  {a.assigned > 0 && (
                    <div className="flex rounded-full overflow-hidden my-5 h-3">
                      {a.ranked.map((r, i) => (
                        <span
                          key={r.person.id}
                          title={r.person.name + " · " + r.count}
                          style={{
                            width: (r.count / a.assigned) * 100 + "%",
                            background: [
                              "#6b58df",
                              "#20b5a6",
                              "#ffad62",
                              "#92b6ff",
                            ][i % 4],
                          }}
                        />
                      ))}
                    </div>
                  )}
                  {a.ranked.map((r) => (
                    <button
                      className="line"
                      key={r.person.id}
                      onClick={() => selectPerson(r.person.id)}
                    >
                      <Avatar p={r.person} />
                      {r.person.name}
                      <b className="ml-auto">{r.count} tickets</b>
                      <ArrowRight size={15} />
                    </button>
                  ))}
                  <h3 className="mt-6">Source tickets</h3>
                  {a.items.map((t) => (
                    <div className="line" key={t.key}>
                      {project ? <IssueLink issue={t.key} /> : <b>{t.key}</b>}
                      {t.summary}
                    </div>
                  ))}
                </section>
                <section className="panel p-6">
                  <h2>
                    {confirmed(a, saved)
                      ? "Practice recorded"
                      : "Transfer knowledge"}
                  </h2>
                  {confirmed(a, saved) && (
                    <aside className="mb-5">
                      <h3>
                        Coverage gained{" "}
                        {risk(a) !== null && "· witnessed practice"}
                      </h3>
                      <p>{saved?.backup.name} completed a witnessed run.</p>
                      <button
                        className="btn mt-3"
                        onClick={() => selectPerson(a.lead!.id)}
                      >
                        Repeat absence simulation
                      </button>
                    </aside>
                  )}
                  <p>
                    Baseline {risk(a) ?? "unknown"} · Current{" "}
                    {risk(a, saved) ?? "unknown"}. A documentation review or
                    witnessed run can change this score.
                  </p>
                  <Tools key={a.id} area={a.area} issue={a.items[0].key} />
                  {saved?.approved && (
                    <Practice
                      key={JSON.stringify([a.id, saved])}
                      area={a}
                      project={project}
                      plan={saved}
                    />
                  )}
                  {saved && <p>Backup: {saved.backup.name || "Pending"}</p>}
                  <div className="flex gap-3 flex-wrap my-5">
                    {a.lead && (
                      <button className="primary" onClick={() => start(a)}>
                        {saved ? "Edit handover" : "Start handover"}
                        <ArrowRight size={16} />
                      </button>
                    )}
                    {saved && (
                      <button
                        className="btn"
                        onClick={() =>
                          download("handover.md", documentText(a, saved))
                        }
                      >
                        <Download size={15} />
                        Full record · includes tickets and notes
                      </button>
                    )}
                    {saved?.approved && validDraft(saved) && (
                      <button
                        className="btn"
                        onClick={() =>
                          download(
                            "operating-guide.txt",
                            guideText(a.area, saved),
                          )
                        }
                      >
                        <Download size={15} />
                        Download guide only
                      </button>
                    )}
                    {project && saved?.approved && (
                      <button
                        className="btn"
                        onClick={() => setPublish(!publish)}
                      >
                        Publish guide…
                      </button>
                    )}
                  </div>
                  {publish && project && saved?.approved && (
                    <aside className="mb-5">
                      <h3>Create a Confluence page</h3>
                      <section className="panel p-4 mt-4 break-words">
                        <b>{guidePage("1", a, saved).title}</b>
                        {guideHeadings.map((q, i) => (
                          <div key={q} className="mt-3">
                            <b>{q}</b>
                            <div className="whitespace-pre-wrap">
                              {saved.answers[i]}
                            </div>
                          </div>
                        ))}
                      </section>
                      <p>
                        Anyone with space access may see the process name, first
                        ticket key and three answers above. Practice notes and
                        ticket descriptions stay out. Check permissions and
                        remove sensitive information first.
                      </p>
                      <SpacePicker value={space} onChange={setSpace} />
                      <button
                        disabled={busy || !/^\d{1,20}$/.test(space.trim())}
                        onClick={postGuide}
                        className="primary"
                      >
                        Confirm publication
                      </button>
                    </aside>
                  )}
                  {saved && (
                    <div className="whitespace-pre-wrap break-words">
                      {documentText(a, saved).split("## Evidence")[0]}
                    </div>
                  )}
                  <aside className="mt-6">
                    <h3 className="flex items-center gap-2">
                      <Sparkles size={17} /> Rovo interview prompt
                    </h3>
                    <p>Open RelayMind Coach in Rovo and use this prompt.</p>
                    Interview me about {a.area} in {project}. Use ticket
                    evidence and design a drill for the backup.
                  </aside>
                </section>
              </div>
            )}
          </>
        ) : page === 0 ? (
          <>
            <div className="overview-title flex justify-between items-center gap-4 flex-wrap">
              <div>
                <h1>Continuity overview</h1>
                <p>
                  Review assignment patterns, then verify who can cover the
                  work.
                </p>
              </div>
              <button
                className="primary"
                onClick={() => selectPerson(focus || selected.lead?.id || "")}
              >
                <FlaskConical size={17} />
                Simulate absence
              </button>
            </div>
            <div className={"spotlight" + (monitor ? " with-watch" : "")}>
              {monitor}{" "}
              <div className="spotlight-main">
                <section className="hero">
                  <Contours />
                  <div className="relative z-10">
                    <div className="eyebrow">
                      {critical.length
                        ? "PRIORITY HANDOVER"
                        : "REVIEW COVERAGE"}
                    </div>
                    <h2>{selected.area}</h2>
                    <p>
                      {selected.lead
                        ? selected.lead.name +
                          " was assigned " +
                          selected.ranked[0].count +
                          " of " +
                          selected.assigned +
                          " tickets with an assignee."
                        : "Review unassigned work."}{" "}
                      {selected.ranked.length === 1 ? "Who can step in?" : ""}
                    </p>
                    <button onClick={() => open(selected)}>
                      Review evidence <ArrowRight size={16} />
                    </button>
                  </div>
                  <div className="distribution">
                    <div className="eyebrow">Assignment share</div>
                    {selected.ranked.slice(0, 3).map(({ person, count }) => (
                      <div className="distribution-row" key={person.id}>
                        <span title={person.name}>{person.name}</span>
                        <div className="track">
                          <i
                            style={{
                              width: (100 * count) / selected.assigned + "%",
                            }}
                          />
                        </div>
                        <b>{Math.round((100 * count) / selected.assigned)}%</b>
                      </div>
                    ))}
                    {selected.ranked.length > 3 && (
                      <small>Top 3 of {selected.ranked.length} assignees</small>
                    )}
                    {!selected.assigned && (
                      <p>No assigned tickets in this sample.</p>
                    )}
                    <small>
                      {selected.items.length - selected.assigned} unassigned ·
                      excluded from shares
                    </small>
                  </div>
                </section>
                <div className="metrics">
                  {[Workflow, Users, TriangleAlert, ShieldCheck].map(
                    (Icon, i) => (
                      <button
                        key={i}
                        className="panel stat"
                        aria-pressed={
                          i === 1
                            ? filter === "Single"
                            : i === 2
                              ? filter === "Critical"
                              : undefined
                        }
                        onClick={() => {
                          if (
                            (i === 1 && filter === "Single") ||
                            (i === 2 && filter === "Critical")
                          ) {
                            setFilter("");
                            return;
                          }
                          go([1, 0, 0, 3][i]);
                          setFilter(["", "Single", "Critical", ""][i]);
                        }}
                      >
                        <span className={"tile t" + i}>
                          <Icon size={20} />
                        </span>
                        <span>
                          <small>
                            {
                              [
                                "Processes",
                                "Single assignee",
                                "Critical risk",
                                "Practiced",
                              ][i]
                            }
                          </small>
                          <strong>
                            {
                              [
                                areas.length,
                                leadStat,
                                critical.length,
                                ready + " / " + areas.length,
                              ][i]
                            }
                          </strong>
                        </span>
                      </button>
                    ),
                  )}
                </div>
              </div>
            </div>{" "}
            <div className="flex flex-wrap gap-3 items-center mt-7 mb-4">
              <h2 className="mr-auto">Process risks</h2>
              {(filter || term) && (
                <button
                  type="button"
                  className="reset-filters"
                  onClick={() => {
                    setFilter("");
                    setTerm("");
                  }}
                >
                  Clear filters
                </button>
              )}
              <div className="search">
                <Search size={16} />
                <input
                  aria-label="Search"
                  placeholder="Find process or person"
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                />
              </div>
              <select
                aria-label="Risk filter"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="">All risks</option>
                <option>Critical</option>
                <option>Watch</option>
                <option>Lower</option>
                <option value="Unknown">Limited or unknown</option>
                <option value="Single">Single assignee</option>
              </select>
            </div>
            {rows(
              [...areas]
                .sort(
                  (x, y) =>
                    (risk(y, plans[y.id]) ?? -1) - (risk(x, plans[x.id]) ?? -1),
                )
                .filter(
                  (x) =>
                    (!filter ||
                      (filter === "Single"
                        ? x.ranked.length === 1
                        : level(risk(x, plans[x.id])) === filter)) &&
                    [x.area, ...x.ranked.map((r) => r.person.name)]
                      .join(" ")
                      .toLowerCase()
                      .includes(term.toLowerCase()),
                ),
            )}
          </>
        ) : page === 3 ? (
          <>
            <div className="chapter">
              <Contours />
              <div>
                <span className="eyebrow">Knowledge transfer</span>
                <h1>Handovers</h1>
                <p>
                  Private practice records. Open a process to review, edit or
                  export its guide.
                </p>
              </div>
              <button className="primary" onClick={() => go(0)}>
                Choose a process <ArrowRight size={16} />
              </button>
            </div>
            <div className="handover-list">
              {areas
                .filter((x) => plans[x.id])
                .map((x) => {
                  const plan = plans[x.id];
                  const done = confirmed(x, plan);
                  return (
                    <button
                      className="panel"
                      key={x.id}
                      onClick={() => open(x)}
                    >
                      <span
                        className={
                          "pill " +
                          (done ? "Lower" : plan.approved ? "Watch" : "Unknown")
                        }
                      >
                        {done
                          ? "Practiced"
                          : plan.approved
                            ? "Drill pending"
                            : "In progress"}
                      </span>
                      <h2>{x.area}</h2>
                      <small>
                        Backup · {plan.backup?.name || "Not selected"}
                      </small>
                      <div className="guide-progress">
                        {["Draft", "Approved", "Practiced"].map((label, i) => (
                          <span
                            key={label}
                            className={
                              i === 0 || (i === 1 ? plan.approved : done)
                                ? "complete"
                                : ""
                            }
                          >
                            {label}
                          </span>
                        ))}
                      </div>
                      <strong>Review handover →</strong>
                    </button>
                  );
                })}
            </div>
            {!areas.some((x) => plans[x.id]) && (
              <div className="panel p-6">
                <BookOpen size={24} />
                <h2 className="mt-3">Prepare your first handover</h2>
                <p>
                  Choose a process, review its tickets and start an interview
                  with Rovo or write a guide.
                </p>
              </div>
            )}
          </>
        ) : (
          <>
            {page === 1 && person ? (
              <Knowledge
                key={project}
                areas={areas}
                plans={plans}
                people={people}
                person={person}
                choose={setFocus}
                open={open}
                simulate={() => go(2)}
              />
            ) : (
              <>
                <div className="chapter">
                  <Contours />
                  <div>
                    <span className="eyebrow">
                      {page === 2 ? "Absence scenario" : "Team coverage"}
                    </span>
                    <h1>
                      {page === 1
                        ? "Knowledge map"
                        : "What if someone is away?"}
                    </h1>
                    {page === 2 && (
                      <p>
                        Select one or two people to see which processes would
                        lose coverage.
                      </p>
                    )}
                  </div>
                  {page === 2 && (
                    <span className="scenario-tag">
                      <FlaskConical size={16} /> Jira stays unchanged
                    </span>
                  )}
                </div>
                {person ? (
                  <Coverage
                    key={JSON.stringify([
                      project,
                      page,
                      person.id,
                      partner?.id,
                    ])}
                    areas={areas}
                    plans={plans}
                    people={people}
                    person={person}
                    partner={partner}
                    away={page === 2}
                    choose={(id) => {
                      setFocus(id);
                      setSecond("");
                    }}
                    add={setSecond}
                    open={open}
                    simulate={() => go(2)}
                  />
                ) : (
                  <p>No assigned tickets.</p>
                )}
              </>
            )}
          </>
        )}
        <footer>
          RelayMind · Private to this Jira account · Assignment patterns are
          signals, not performance ratings.
        </footer>
      </main>
      {info && (
        <div className="overlay" onClick={() => setInfo(false)}>
          <div
            className="panel p-7 max-w-lg"
            role="dialog"
            aria-label="How it works"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="float-right"
              aria-label="Close"
              onClick={() => setInfo(false)}
            >
              <X />
            </button>
            <h2>How it works</h2>
            <p>
              We sample up to 100 recently updated completed tickets. Each
              process uses the first component or falls back to issue type.
            </p>
            <p>
              The index combines assignment share (25), sole responsibility
              (20), logged effort (15), confirmed documentation gaps (15),
              blocking links (10), high priorities (10) and lack of witnessed
              cover (5). Unknown signals add zero. Watch begins at 50 and
              critical at 75. Fewer than five assigned tickets receive no score.
              Five to nine are capped at 74.
            </p>
            <p>
              This is a heuristic, not a probability. Small samples are
              uncertain. Ties use account ID. No assignee means unknown. A
              reviewer records the drill manually.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
function IssueLink({ issue }: { issue: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <button
      className="text-indigo-700 font-semibold underline"
      onClick={async () => {
        try {
          const { router } = await import("@forge/bridge");
          await router.open("/browse/" + encodeURIComponent(issue));
          setFailed(false);
        } catch {
          setFailed(true);
        }
      }}
    >
      {issue}
      {failed ? " · Open failed, retry" : " ↗"}
    </button>
  );
}
type Summary = {
  area: string;
  assigned: number;
  score: number | null;
  lead: string | null;
  keys: string[];
};
function TicketPanel({ issue }: { issue: string }) {
  const [data, setData] = useState<Summary>();
  const [error, setError] = useState(false);
  async function refresh() {
    setError(false);
    setData(undefined);
    try {
      const { invoke } = await import("@forge/bridge");
      const result = await invoke<Summary>("ticket", { issue });
      setData("body" in result ? result.body : result);
    } catch {
      setError(true);
    }
  }
  React.useEffect(() => {
    void refresh();
  }, [issue]);
  if (error)
    return (
      <div className="p-4" role="alert">
        Check your Jira permissions.{" "}
        <button className="btn" onClick={() => void refresh()}>
          Retry
        </button>
      </div>
    );
  if (!data)
    return (
      <p role="status" className="p-4">
        Checking related work…
      </p>
    );
  return (
    <section className="panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2>{data.area}</h2>
        {data.score !== null && (
          <span className={"pill " + level(data.score)}>
            {level(data.score)} {data.score}
          </span>
        )}
      </div>
      <p>
        {data.assigned
          ? data.lead +
            " has the most assignments across " +
            data.assigned +
            " assigned, completed tickets. Confirm coverage with the team."
          : "Not enough assigned, completed work to estimate coverage."}
      </p>
      {data.keys.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-3">
          Related work{" "}
          {data.keys.map((k) => (
            <IssueLink key={k} issue={k} />
          ))}
        </div>
      )}
      {data.score === null && <p>Insufficient evidence for a risk score.</p>}
      <Tools key={issue} area={data.area} issue={issue} />
      <p>
        Open RelayMind in the project to save a handover and schedule practice.
      </p>
    </section>
  );
}
const root = createRoot(document.getElementById("root")!);
async function boot() {
  root.render(
    <p role="status" className="p-5">
      Connecting to Jira…
    </p>,
  );
  try {
    const { view } = await import("@forge/bridge");
    const context = await view.getContext();
    root.render(
      context.moduleKey === "relaymind-ticket" ? (
        <TicketPanel issue={context.extension.issue.key} />
      ) : (
        <App initial={context.extension.project?.key} />
      ),
    );
  } catch {
    root.render(
      <div role="alert" className="p-5">
        Jira context unavailable.{" "}
        <button className="btn" onClick={() => void boot()}>
          Retry connection
        </button>
      </div>,
    );
  }
}
void boot();
