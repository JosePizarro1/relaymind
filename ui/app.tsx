import { hasRunEvidence } from "../src/model";
import { Drill } from "./Drill";
import { guidePage } from "../src/model";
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
  GitFork,
  Layers,
  Network,
  Orbit,
  RotateCcw,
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
  impact,
  confirmed,
  level,
  documentText,
  questions,
  validDraft,
  projectKey,
} from "../src/model";
import { sample, example } from "./sample";
declare const LOCAL: boolean;
const key = "relaymind.demo.v1";
function restore(): Plans {
  try {
    return JSON.parse(localStorage.getItem(key) || "{}");
  } catch {
    return {};
  }
}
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
function score(a: Area, p?: Plan) {
  const n = risk(a, p);
  return (
    <span className={"pill " + level(n)}>
      {level(n)} {n ?? "—"}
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
function App({ initial = "" }: { initial?: string }) {
  const [welcome, setWelcome] = useState(!LOCAL);
  React.useEffect(() => {
    if (initial) void scan();
  }, []);

  const [publish, setPublish] = useState(false),
    [space, setSpace] = useState(""),
    [reset, setReset] = useState(false);
  const [tickets, setTickets] = useState<Ticket[]>(sample),
    [plans, setPlans] = useState<Plans>(restore);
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
  const hits = person
    ? areas
        .map((x) => ({
          ...impact(
            x,
            partner ? [person.id, partner.id] : person.id,
            plans[x.id],
          ),
          x,
        }))
        .filter((x) => x.owned)
    : [];
  function go(i: number) {
    setPublish(false);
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
    setChosen(x.id);
    setDraft(undefined);
    setMsg("");
    window.scrollTo(0, 0);
  }
  function loadDemo() {
    setWelcome(false);
    setTickets(sample);
    setPlans(restore());
    setProject("");
    setFocus("");
    go(0);
  }
  async function scan() {
    setBusy(true);
    setMsg("");
    try {
      const id = projectKey(query.trim().toUpperCase());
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
      setTickets(data.tickets);
      setPlans(data.plans);
      setFocus("");
      go(0);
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
        backup: people.find((y) => y.id !== x.lead?.id) || { id: "", name: "" },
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
      if (project)
        await (
          await import("@forge/bridge")
        ).invoke("save", { project, id: a.id, plan: p });
      else localStorage.setItem(key, JSON.stringify(next));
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
        {!list.length && <p className="p-6">No matches. Try another filter.</p>}
      </div>
    );
  }
  function picker() {
    return (
      <div className="flex flex-wrap gap-2 my-5">
        {people.map((p) => (
          <button
            className={"btn " + (p.id === person?.id ? "active" : "")}
            key={p.id}
            onClick={() => {
              setFocus(p.id);
              setSecond("");
            }}
          >
            <Avatar p={p} />
            {p.name}
          </button>
        ))}
      </div>
    );
  }
  if (welcome)
    return (
      <main className="wrap">
        <div className="panel max-w-2xl mx-auto p-7 mt-6">
          <div className="flex items-center gap-3 mb-6">
            <span className="logo">
              <Orbit size={24} />
            </span>
            <strong>RelayMind for Jira</strong>
          </div>
          <h1>Who can step in?</h1>
          <p>
            Review up to 100 recently updated completed tickets. Only work you
            can access is included.
          </p>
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
                placeholder="OPS"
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
              <button
                disabled={busy}
                type="button"
                className="btn"
                onClick={loadDemo}
              >
                Explore sample data
              </button>
            </div>
          </form>
          {msg && <p role="alert">{msg}</p>}
        </div>
      </main>
    );
  const saved = a && plans[a.id];
  const leadStat = areas.filter((x) => x.ranked.length === 1).length;
  const selected =
    critical[0] ||
    [...areas].sort(
      (x, y) => (risk(y, plans[y.id]) ?? -1) - (risk(x, plans[x.id]) ?? -1),
    )[0];
  return (
    <>
      <header>
        <div className="wrap flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2 text-xl font-bold tracking-tight">
            <span className="logo">
              <Orbit size={23} />
            </span>
            RelayMind
          </div>
          <nav>
            {tabs.map((t, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={t}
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
      <main className="wrap">
        <div className="flex flex-wrap gap-3 items-center mb-6">
          <span className="eyebrow">
            <span className="dot" />{" "}
            {project ? "JIRA · " + project : "SAMPLE DATA · NORTHSTAR"}
          </span>
          <span className="muted">{tickets.length} completed tickets</span>
          {!LOCAL && (
            <form
              className="flex gap-2 flex-wrap"
              onSubmit={(e) => {
                e.preventDefault();
                scan();
              }}
            >
              <input
                aria-label="Project key"
                value={query}
                placeholder="Project key"
                onChange={(e) => setQuery(e.target.value)}
              />
              <button className="btn" disabled={busy}>
                <RefreshCw size={15} />
                {busy ? "Loading…" : "Scan Jira"}
              </button>
              {project && (
                <button type="button" className="btn" onClick={loadDemo}>
                  Demo
                </button>
              )}
            </form>
          )}
          {!project && (
            <button
              className="ml-auto flex items-center gap-1 muted"
              onClick={() => {
                setReset(true);
              }}
            >
              <RotateCcw size={14} />
              Reset demo
            </button>
          )}
        </div>
        {msg && (
          <div role="status" className="panel p-4 mb-4">
            {msg}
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
            <div className="flex items-center gap-4 flex-wrap">
              <h1>{a.area}</h1>
              {score(a, saved)}
            </div>
            {draft ? (
              <section className="panel p-6 mt-5 form">
                <h2>Handover interview</h2>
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
                        backup: people.find((p) => p.id === e.target.value)!,
                        verified: false,
                        proof: "",
                        approved: false,
                      })
                    }
                  >
                    {!people.some((p) => p.id === draft.backup.id) && (
                      <option value={draft.backup.id}>
                        {draft.backup.name || "No alternative assignee"}
                      </option>
                    )}
                    {people
                      .filter((p) => p.id !== a.lead?.id)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                  </select>
                </label>
                {!project && a.area === "Payment recovery" && (
                  <button
                    className="btn mt-4"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        answers: example,
                        approved: false,
                        verified: false,
                        proof: "",
                      })
                    }
                  >
                    Use sample interview
                  </button>
                )}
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
                  Projected risk {risk(a, draft)}
                </div>
              </section>
            ) : (
              <div className="grid lg:grid-cols-2 gap-5 mt-6">
                <section className="panel p-6">
                  <h2>Why this score?</h2>
                  {a.assigned > 0 ? (
                    <div className="mt-4 mb-6">
                      {breakdown(a, saved).map(({ label, value }) => (
                        <div
                          className="flex justify-between py-2 border-b border-slate-100"
                          key={label}
                        >
                          <span>{label}</span>
                          <b
                            className={
                              value < 0 ? "text-teal-700" : "text-indigo-700"
                            }
                          >
                            {value > 0 ? "+" : ""}
                            {value}
                          </b>
                        </div>
                      ))}
                      <p>Minimum 0 · This index is not a probability.</p>
                    </div>
                  ) : (
                    <p>Unassigned tickets cannot establish coverage.</p>
                  )}
                  {a.assigned < 3 && (
                    <aside className="mb-4">
                      Limited evidence. Check the workflow with its owner before
                      acting.
                    </aside>
                  )}
                  <h2>Assignment evidence</h2>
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
                        Coverage gained · −{risk(a)! - risk(a, saved)!} points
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
                    {risk(a, saved) ?? "unknown"}. Only an attested practice run
                    changes the score.
                  </p>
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
                        Export Markdown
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
                        {questions.map((q, i) => (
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
                      <label>
                        Confluence space ID
                        <input
                          className="w-full"
                          placeholder="Numeric space ID"
                          value={space}
                          onChange={(e) => setSpace(e.target.value)}
                        />
                      </label>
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
                    <p>
                      {project
                        ? "Open RelayMind Coach in Rovo and use this prompt."
                        : "Offline preview. Rovo requires an installed Forge app."}
                    </p>
                    Interview me about {a.area} in {project || "OPS"}. Use
                    ticket evidence and design a drill for the backup.
                  </aside>
                </section>
              </div>
            )}
          </>
        ) : page === 0 ? (
          <>
            <div className="flex justify-between items-center gap-4 flex-wrap">
              <div>
                <h1>Continuity overview</h1>
                <p>Find knowledge gaps and prepare someone to step in.</p>
              </div>
              <button
                className="primary"
                onClick={() => selectPerson(focus || selected.lead?.id || "")}
              >
                <FlaskConical size={17} />
                Simulate absence
              </button>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 my-6">
              {[Workflow, Users, TriangleAlert, ShieldCheck].map((Icon, i) => (
                <button
                  key={i}
                  className="panel stat"
                  onClick={() => {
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
              ))}
            </div>
            <section className="hero">
              <div className="relative z-10">
                <div className="eyebrow">
                  {critical.length ? "PRIORITY HANDOVER" : "REVIEW COVERAGE"}
                </div>
                <h2>{selected.area}</h2>
                <p>
                  {selected.lead
                    ? selected.lead.name +
                      " holds " +
                      selected.ranked[0].count +
                      " of " +
                      selected.assigned +
                      " assigned tickets."
                    : "Review unassigned work."}{" "}
                  {selected.ranked.length === 1 ? "Who can step in?" : ""}
                </p>
                <button onClick={() => open(selected)}>
                  Review evidence <ArrowRight size={16} />
                </button>
              </div>
              <svg viewBox="0 0 380 190" aria-hidden="true">
                {[45, 76, 108, 141, 176].map((r) => (
                  <circle
                    key={r}
                    cx="200"
                    cy="94"
                    r={r}
                    fill="none"
                    stroke="#b5baff"
                    opacity=".27"
                  />
                ))}
                {[
                  [96, 61],
                  [260, 48],
                  [320, 168],
                  [160, 160],
                  [241, 168],
                  [139, 3],
                  [355, 15],
                ].map(([x, y], i) => (
                  <g key={i}>
                    <path
                      d={"M200 94 L" + x + " " + y}
                      stroke="#c7c7ff"
                      strokeDasharray="4 4"
                      opacity=".6"
                    />
                    <circle
                      cx={x}
                      cy={y}
                      r={i % 2 ? 7 : 11}
                      fill={i % 2 ? "#a69fff" : "#75e1d6"}
                    />
                  </g>
                ))}
                <circle cx="200" cy="94" r="25" fill="white" />
                <GitFork x={188} y={82} color="#5147d9" />
              </svg>
            </section>
            <div className="flex flex-wrap gap-3 items-center mt-7 mb-4">
              <h2 className="mr-auto">Process risks</h2>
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
                <option>Unknown</option>
                <option value="Single">Single assignee</option>
              </select>
            </div>
            {rows(
              areas.filter(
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
            <h1>Handovers</h1>
            <p className="mb-6">
              Private practice records. Open a process to review, edit or export
              its guide.
            </p>
            {rows(areas.filter((x) => plans[x.id]))}
            <button className="primary mt-5" onClick={() => go(0)}>
              Choose a process
            </button>
          </>
        ) : (
          <>
            <h1>{page === 1 ? "Knowledge map" : "What if someone is away?"}</h1>
            <p>
              {page === 1
                ? "Explore connections between assignees and completed work."
                : "Select a person to simulate absence without changing Jira."}
            </p>
            {picker()}
            {page === 2 && person && (
              <label>
                Also away
                <select
                  aria-label="Also away"
                  value={partner?.id || ""}
                  onChange={(e) => setSecond(e.target.value)}
                >
                  <option value="">Nobody else</option>
                  {people
                    .filter((y) => y.id !== person.id)
                    .map((y) => (
                      <option value={y.id} key={y.id}>
                        {y.name}
                      </option>
                    ))}
                </select>
              </label>
            )}
            {person ? (
              <>
                <section className="panel p-6">
                  <div className="flex items-center gap-3 flex-wrap">
                    <Avatar p={person} />
                    <h2>{person.name}</h2>
                    <span className="ml-auto">
                      {partner && partner.name + " also away · "}
                      {hits.length} connected processes
                    </span>
                  </div>
                  {page === 1 && (
                    <div className="my-5 grid gap-4 sm:grid-cols-2">
                      {hits.map((h) => (
                        <button
                          key={h.x.id}
                          className="p-4 bg-indigo-50 rounded-xl text-left"
                          onClick={() => open(h.x)}
                        >
                          <div className="flex gap-2 items-center">
                            <GitFork size={18} />
                            <b>{h.x.area}</b>
                          </div>
                          <div className="flex h-2 gap-1 my-3">
                            {h.x.items.map((t) => (
                              <span
                                key={t.key}
                                title={t.key}
                                className={
                                  t.owner?.id === person.id
                                    ? "bg-indigo-600 flex-1 rounded"
                                    : "bg-slate-300 flex-1 rounded"
                                }
                              />
                            ))}
                          </div>
                          {h.owned} of {h.x.items.length} tickets ·{" "}
                          {Math.round((h.owned / h.x.items.length) * 100)}%
                        </button>
                      ))}
                    </div>
                  )}
                  {page === 2 && (
                    <aside className="my-5">
                      <h2>
                        {hits.filter((h) => h.exposed).length} without other
                        observed coverage
                      </h2>
                      <p>
                        {hits.reduce((n, h) => n + h.owned, 0)} historical
                        tickets affected. Scores show the baseline before
                        absence. Other assignees are candidates only. Confirm
                        their readiness through a practice run.
                      </p>
                    </aside>
                  )}
                  {hits.map((h) => (
                    <button
                      key={h.x.id}
                      className="line flex-wrap text-left"
                      onClick={() => open(h.x)}
                    >
                      <GitFork size={18} />
                      <b>{h.x.area}</b>
                      <span className="muted">{h.owned} tickets</span>
                      <span className="ml-auto">
                        {h.alternatives.join(", ") || "No backup observed"}
                      </span>
                      {score(h.x, plans[h.x.id])}
                      <ChevronRight size={16} />
                    </button>
                  ))}
                </section>
                <button
                  className="primary mt-5"
                  onClick={() =>
                    page === 1
                      ? go(2)
                      : open((hits.find((h) => h.exposed) || hits[0]).x)
                  }
                >
                  {page === 1 ? "Simulate absence" : "Review priority process"}
                  <ArrowRight size={15} />
                </button>
              </>
            ) : (
              <p>No assigned tickets.</p>
            )}
          </>
        )}
        <footer>
          RelayMind ·{" "}
          {project
            ? "Private to this Jira account"
            : "Fictional workspace · Stored in this browser"}{" "}
          · Assignment patterns are signals, not performance ratings.
        </footer>
      </main>
      {reset && (
        <div className="overlay">
          <div role="dialog" className="panel p-6">
            <h2>Clear local sample handovers?</h2>
            <p>All sample notes in this browser will be removed.</p>
            <div className="flex gap-3 mt-5">
              <button className="btn" onClick={() => setReset(false)}>
                Cancel
              </button>
              <button
                className="primary"
                onClick={() => {
                  localStorage.removeItem(key);
                  setReset(false);
                  loadDemo();
                }}
              >
                Clear sample data
              </button>
            </div>
          </div>
        </div>
      )}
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
              Risk = 60 × top share, rounded, plus 25 for a sole assignee and 15
              for at least three assigned tickets. A witnessed drill subtracts
              45, with a floor of zero. Critical starts at 75 and Watch at 50.
            </p>
            <p>
              This is a heuristic, not a probability. Small samples are
              uncertain. Ties use account ID. No assignee means unknown. A
              reviewer records the drill manually.
            </p>
            <p>
              Try Payment recovery → Start handover → Use sample interview.
              Review the guide and record a fictional exercise.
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
      <p>Open RelayMind in this project to simulate an absence.</p>
    </section>
  );
}
const root = createRoot(document.getElementById("root")!);
async function boot() {
  if (LOCAL) {
    root.render(<App />);
    return;
  }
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
