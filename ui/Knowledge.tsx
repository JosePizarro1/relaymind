import React, { useState, useRef, useEffect } from "react";
import {
  ReactFlow,
  Background,
  Handle,
  Position,
  useReactFlow,
  useViewport,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import {
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
  Plus,
  Minus,
  Maximize,
  RotateCcw,
  Workflow,
  FlaskConical,
  ArrowUpRight,
  Check,
  Moon,
  Sun,
  GripVertical,
} from "lucide-react";
import type { Person, Area, Plans } from "../src/model";
import { coverage } from "../src/coverage";

type Row = ReturnType<typeof coverage>[number];
const labels: Record<string, string> = {
  gap: "No backup",
  review: "Needs verification",
  ready: "Practiced",
};
const colors: Record<string, string> = {
  gap: "#e15264",
  review: "#d58c22",
  ready: "#10947a",
};
function Face({ p }: { p: Person }) {
  const hue = Array.from(p.id).reduce((s, c) => s + c.charCodeAt(0), 0) % 360;
  return (
    <span
      className="km-face"
      aria-hidden="true"
      style={{
        backgroundColor: "hsl(" + hue + ",58%,90%)",
        color: "hsl(" + hue + ",55%,29%)",
      }}
    >
      {p.name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}
type Hub = Node<{ person: Person; count: number }, "hub">;
type Work = Node<{ row: Row; left: boolean; view: () => void }, "work">;
function PersonNode({ data: { person, count } }: NodeProps<Hub>) {
  return (
    <div className="km-hub">
      <Handle id="l" type="source" position={Position.Left} />
      <Face p={person} />
      <b>{person.name}</b>
      <span>{count} completed tickets</span>
      <Handle id="r" type="source" position={Position.Right} />
    </div>
  );
}
function WorkNode({ data: { row, left, view } }: NodeProps<Work>) {
  const { area, candidate, owned, state } = row;
  return (
    <div className="km-work" data-status={state}>
      <Handle type="target" position={left ? Position.Right : Position.Left} />
      <div className="km-top">
        <GripVertical size={15} />
        <span>{labels[state]}</span>
        <small>
          {owned}/{area.items.length} tickets
        </small>
      </div>
      <button type="button" className="nodrag" onClick={view} title={area.area}>
        <b>{area.area}</b>
        <ChevronRight size={15} />
      </button>
      <div className="km-bottom">
        {candidate ? (
          <>
            <Face p={candidate} />
            <span>{candidate.name}</span>
            {state === "review" && row.others.length > 1 && (
              <small>+{row.others.length - 1}</small>
            )}
          </>
        ) : (
          <>
            <Workflow size={14} />
            Review handover
          </>
        )}
      </div>
    </div>
  );
}
const nodeTypes = { hub: PersonNode, work: WorkNode };
function Zoom({ reset }: { reset: () => void }) {
  const { fitView, zoomIn, zoomOut } = useReactFlow();
  const { zoom } = useViewport();
  return (
    <div className="km-zoom">
      <button title="Zoom out" aria-label="Zoom out" onClick={() => zoomOut()}>
        <Minus size={16} />
      </button>
      <span>{Math.round(zoom * 100)}%</span>
      <button title="Zoom in" aria-label="Zoom in" onClick={() => zoomIn()}>
        <Plus size={16} />
      </button>
      <button
        title="Fit map"
        aria-label="Fit map"
        onClick={() => fitView({ padding: 0.1, maxZoom: 1.15 })}
      >
        <Maximize size={15} />
      </button>
      <button title="Reset layout" aria-label="Reset layout" onClick={reset}>
        <RotateCcw size={15} />
      </button>
    </div>
  );
}
function Canvas({
  rows,
  person,
  view,
  reset,
}: {
  rows: Row[];
  person: Person;
  view: (row: Row) => void;
  reset: () => void;
}) {
  const nodes: (Hub | Work)[] = [
    {
      type: "hub",
      id: "center",
      position: { x: 0, y: 0 },
      data: { person, count: rows.reduce((n, r) => n + r.owned, 0) },
    },
  ];
  const edges = rows.map((row, i) => {
    const left = i % 2 === 0,
      side = left ? "l" : "r";
    const size = left
      ? Math.ceil(rows.length / 2)
      : Math.floor(rows.length / 2);
    const y = (Math.floor(i / 2) - (size - 1) / 2) * 150;
    nodes.push({
      type: "work",
      id: "w" + i,
      position: { x: left ? -434 : 380, y },
      data: { row, left, view: () => view(row) },
    });
    return {
      source: "center",
      sourceHandle: side,
      target: "w" + i,
      id: "e" + i,
      style: {
        stroke: colors[row.state],
        strokeWidth: 1.8,
        strokeDasharray: row.state === "review" ? "5 4" : undefined,
      },
    };
  });
  return (
    <ReactFlow
      defaultNodes={nodes}
      defaultEdges={edges}
      nodeTypes={nodeTypes}
      fitView
      fitViewOptions={{ padding: 0.1, maxZoom: 1.15, minZoom: 0.35 }}
      minZoom={0.05}
      maxZoom={2}
      nodesConnectable={false}
      edgesFocusable={false}
      deleteKeyCode={null}
      onNodeClick={(_, node) => {
        if (node.type === "work") node.data.view();
      }}
      preventScrolling={false}
      zoomOnScroll={false}
      zoomOnPinch={true}
      onInit={(flow) => {
        if (rows.length > 8) flow.setCenter(98, 54, { zoom: 0.85 });
      }}
    >
      <Background gap={18} size={1.15} color="var(--km-dot)" />
      <Zoom reset={reset} />
    </ReactFlow>
  );
}
function Explore({
  rows,
  people,
  person,
  change,
  view,
  map,
}: {
  rows: Row[];
  people: Person[];
  person: Person;
  change: (p: Person) => void;
  view: (r: Row) => void;
  map: () => void;
}) {
  const [focus, pick] = useState("");
  const current = rows.find((r) => r.area.id === focus) ?? rows[0];
  const gaps = rows.filter((r) => r.state === "gap");
  const rest = rows.filter((r) => r !== current);
  if (!current)
    return (
      <div className="rm-empty">
        No matching assignments. Select another filter or teammate.
      </div>
    );
  const index = rows.indexOf(current);
  const total = current.area.items.length;
  const share = Math.round((100 * current.owned) / total);
  const step = (n: number) =>
    pick(rows[(index + n + rows.length) % rows.length].area.id);
  return (
    <div className="rm-explore">
      <div className="rm-side">
        <section>
          <h3>
            No backup <span>{gaps.length}</span>
          </h3>
          {gaps.length ? (
            gaps.map((r) => (
              <button
                key={r.area.id}
                aria-pressed={current === r}
                onClick={() => pick(r.area.id)}
              >
                <span className="rm-signal" />
                <span>
                  {r.area.area}
                  <small>{r.owned} assigned</small>
                </span>
                <ChevronRight size={16} />
              </button>
            ))
          ) : (
            <p>No gaps in this selection.</p>
          )}
        </section>
        <section>
          <h3>
            Team <span>{people.length}</span>
          </h3>
          {people.map((p) => (
            <button
              key={p.id}
              onClick={() => change(p)}
              aria-pressed={p.id === person.id}
            >
              <Face p={p} />
              <span>{p.name}</span>
              {p.id === person.id && <Check size={15} />}
            </button>
          ))}
        </section>
      </div>
      <div className="rm-main">
        <section className="rm-feature" data-status={current.state}>
          <div className="rm-caption">
            <span>
              <i />
              {labels[current.state]}
            </span>
            {rows.length > 1 && (
              <div>
                <button aria-label="Previous process" onClick={() => step(-1)}>
                  <ChevronLeft size={17} />
                </button>
                {index + 1} / {rows.length}
                <button aria-label="Next process" onClick={() => step(1)}>
                  <ChevronRight size={17} />
                </button>
              </div>
            )}
          </div>
          <div className="rm-story" aria-live="polite">
            <div>
              <h2>{current.area.area}</h2>
              <p>
                {person.name} was assigned {current.owned} of {total} completed
                tickets.
              </p>
              <p>
                {current.state === "gap"
                  ? "No other assignee or practiced backup in this sample."
                  : (current.state === "ready"
                      ? "Practiced backup"
                      : "Potential backup") +
                    " · " +
                    (current.candidate?.name ?? "Unconfirmed")}
              </p>
            </div>
            <div
              className="rm-orbit"
              aria-label={
                share + "% of completed tickets assigned to " + person.name
              }
            >
              <svg viewBox="0 0 180 180" aria-hidden="true">
                {[86, 74, 62].map((n) => (
                  <circle
                    key={n}
                    cx="90"
                    cy="90"
                    r={n}
                    stroke="white"
                    strokeOpacity=".22"
                    fill="none"
                  />
                ))}
                <circle
                  cx="90"
                  cy="90"
                  r="62"
                  fill="none"
                  stroke="var(--glow)"
                  strokeWidth="5"
                  strokeLinecap="round"
                  pathLength="100"
                  strokeDasharray={share + " 100"}
                  transform="rotate(-90 90 90)"
                />
                <circle cx="90" cy="16" r="4" fill="white" />
                <circle cx="159" cy="141" r="5" fill="var(--glow)" />
              </svg>
              <strong>{share}%</strong>
              <span>Assigned</span>
            </div>
          </div>
          <div className="rm-actions">
            <button onClick={() => view(current)}>
              View evidence <ArrowUpRight size={16} />
            </button>
            <button onClick={map}>
              <Workflow size={16} /> Open map
            </button>
          </div>
        </section>
        {rest.length > 0 && (
          <>
            <h3>
              Other processes <span>{rest.length}</span>
            </h3>
            <div className="rm-cards">
              {rest.map((r) => (
                <button
                  key={r.area.id}
                  data-status={r.state}
                  onClick={() => pick(r.area.id)}
                >
                  <span>
                    <i />
                    {labels[r.state]}
                  </span>
                  <b>{r.area.area}</b>
                  <small>
                    {r.owned} of {r.area.items.length} assigned
                  </small>
                  <div className="rm-meter">
                    <div
                      style={{
                        width: (100 * r.owned) / r.area.items.length + "%",
                      }}
                    />
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function Knowledge({
  areas,
  plans,
  people,
  person,
  choose,
  open,
  simulate,
}: {
  areas: Area[];
  plans: Plans;
  people: Person[];
  person: Person;
  choose: (id: string) => void;
  open: (a: Area) => void;
  simulate: () => void;
}) {
  const [graph, showGraph] = useState(false);
  const [query, search] = useState(""),
    [menu, toggle] = useState(false),
    [filter, setFilter] = useState(""),
    [selected, view] = useState<Row>(),
    [version, rebuild] = useState(0),
    [dark, theme] = useState(false),
    [failed, error] = useState(false);
  const close = useRef<HTMLButtonElement>(null);
  const rows = coverage(areas, plans, [person.id]);
  const subset = rows.filter((r) => !filter || filter === r.state);
  const matches = people
    .filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));
  function change(p: Person) {
    choose(p.id);
    view(undefined);
    setFilter("");
    toggle(false);
    search("");
  }
  useEffect(() => {
    if (selected) {
      close.current?.focus({ preventScroll: true });
      error(false);
    }
  }, [selected]);
  return (
    <section
      className={"km" + (dark ? " km-night" : "")}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          view(undefined);
          toggle(false);
        }
      }}
    >
      <div className="km-title">
        <h1>Knowledge map</h1>
        <div className="rm-switch">
          {["Explore", "Map"].map((label, i) => (
            <button
              key={label}
              aria-pressed={graph === Boolean(i)}
              onClick={() => {
                showGraph(Boolean(i));
                view(undefined);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <button className="primary" onClick={simulate}>
          <FlaskConical size={16} />
          Simulate absence
        </button>
      </div>
      <div className="km-shell">
        <div className="km-toolbar">
          <div
            className="km-picker"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as HTMLElement))
                toggle(false);
            }}
          >
            <button
              aria-expanded={menu}
              onClick={() => {
                search("");
                toggle(!menu);
              }}
            >
              <Face p={person} />
              <b>{person.name}</b>
              <ChevronDown size={15} />
            </button>
            {menu && (
              <div className="km-menu">
                <div>
                  <Search size={16} />
                  <input
                    aria-label="Find teammate"
                    placeholder="Find a teammate"
                    autoFocus
                    value={query}
                    onChange={(e) => search(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && matches.length === 1)
                        change(matches[0]);
                    }}
                  />
                </div>
                {matches.map((p) => (
                  <button key={p.id} onClick={() => change(p)}>
                    <Face p={p} />
                    {p.name}
                    {p.id === person.id && <Check size={14} />}
                  </button>
                ))}
                {!matches.length && <p>No matching teammates</p>}
              </div>
            )}
          </div>
          <div className="km-filters">
            {["", "gap", "review", "ready"].map((k) => {
              const n = rows.filter((r) => !k || r.state === k).length;
              return (
                <button
                  key={k}
                  data-status={k}
                  aria-pressed={filter === k}
                  disabled={!n}
                  onClick={() => {
                    view(undefined);
                    setFilter(k === filter ? "" : k);
                  }}
                >
                  {k && <i />}
                  {labels[k] || "All"} <b>{n}</b>
                </button>
              );
            })}
          </div>
          <button
            className="km-mode"
            aria-label="Dark map"
            aria-pressed={dark}
            title="Toggle map theme"
            onClick={() => theme(!dark)}
          >
            {dark ? <Sun size={17} /> : <Moon size={17} />}
          </button>
        </div>
        <div className={graph ? "km-stage" : "rm-stage"}>
          {graph ? (
            <Canvas
              key={JSON.stringify([person.id, filter, version])}
              rows={subset}
              person={person}
              view={view}
              reset={() => rebuild((v) => v + 1)}
            />
          ) : (
            <Explore
              key={JSON.stringify([person.id, filter])}
              rows={subset}
              people={people}
              person={person}
              change={change}
              view={view}
              map={() => showGraph(true)}
            />
          )}
          {selected && (
            <div
              className="km-drawer"
              role="region"
              aria-label="Process evidence"
              key={selected.area.id}
              data-status={selected.state}
            >
              <div className="km-title">
                <span>{labels[selected.state]}</span>
                <button
                  ref={close}
                  aria-label="Close evidence"
                  onClick={() => view(undefined)}
                >
                  <X size={18} />
                </button>
              </div>
              <h2>{selected.area.area}</h2>
              <p>
                {person.name} was assigned {selected.owned} of{" "}
                {selected.area.items.length} completed tickets.
              </p>
              <h3>Coverage</h3>
              {selected.state === "gap" ? (
                <p>No other assignee or practiced backup in this sample.</p>
              ) : (
                <>
                  {selected.state === "ready" && selected.candidate && (
                    <div className="km-option">
                      <Face p={selected.candidate} />
                      {selected.candidate.name} · Practiced
                    </div>
                  )}
                  {selected.others
                    .filter(
                      (r) =>
                        selected.state !== "ready" ||
                        r.person.id !== selected.candidate?.id,
                    )
                    .map((r) => (
                      <button
                        className="km-option"
                        key={r.person.id}
                        onClick={() => change(r.person)}
                      >
                        <Face p={r.person} />
                        {r.person.name} <small>{r.count} assigned</small>
                      </button>
                    ))}
                  <p>Confirm readiness with a practice run.</p>
                </>
              )}
              <button className="primary" onClick={() => open(selected.area)}>
                Review handover <ChevronRight size={15} />
              </button>
              <h3>Source tickets · {selected.area.items.length}</h3>
              {failed && <p role="alert">Could not open Jira. Try again.</p>}
              {selected.area.items.map((t) => (
                <button
                  className="km-ticket"
                  key={t.key}
                  onClick={async () => {
                    try {
                      const { router } = await import("@forge/bridge");
                      await router.open("/browse/" + encodeURIComponent(t.key));
                      error(false);
                    } catch {
                      error(true);
                    }
                  }}
                >
                  <b>
                    {t.key} <ArrowUpRight size={13} />
                  </b>
                  {t.summary}
                  <small>{t.owner?.name || "Unassigned"}</small>
                </button>
              ))}
            </div>
          )}
        </div>
        {graph && (
          <div className="km-foot">
            Drag nodes or the canvas · Select a process for tickets · Dashed
            lines indicate unverified coverage
          </div>
        )}
      </div>
    </section>
  );
}
