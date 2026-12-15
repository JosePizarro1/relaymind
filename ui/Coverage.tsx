import React, { useState } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Users,
  UserRoundX,
  Network,
} from "lucide-react";
import { coverage } from "../src/coverage";
import type { Person, Area, Plans } from "../src/model";

const states = [
  { key: "gap", title: "No backup seen", Icon: UserRoundX },
  { key: "review", title: "Needs verification", Icon: Users },
  { key: "ready", title: "Practiced backup", Icon: ShieldCheck },
];
function Badge({ person }: { person: Person }) {
  return (
    <div className="cm-person">
      <span aria-hidden="true">
        {person.name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((s) => s[0])
          .join("")
          .toUpperCase()}
      </span>
      <b>{person.name}</b>
    </div>
  );
}
export function Coverage({
  areas,
  plans,
  people,
  person,
  partner,
  away,
  choose,
  add,
  open,
  simulate,
}: {
  areas: Area[];
  plans: Plans;
  people: Person[];
  person: Person;
  partner?: Person;
  away: boolean;
  choose: (id: string) => void;
  add: (id: string) => void;
  open: (area: Area) => void;
  simulate: () => void;
}) {
  const [filter, setFilter] = useState("");
  const [start, setStart] = useState(0);
  const all = coverage(
    areas,
    plans,
    partner ? [person.id, partner.id] : [person.id],
  );
  const rows = all.filter((r) => !filter || r.state === filter);
  const shown = rows.slice(start, start + 4);
  const ordered = [...people].sort((a, b) => a.name.localeCompare(b.name));
  return (
    <section className="cm">
      <div className="cm-controls">
        <label>
          {away ? "Away" : "Assignee"}
          <select value={person.id} onChange={(e) => choose(e.target.value)}>
            {ordered.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        {away && (
          <label>
            Also away
            <select
              value={partner?.id || ""}
              onChange={(e) => add(e.target.value)}
            >
              <option value="">Nobody else</option>
              {ordered
                .filter((p) => p.id !== person.id)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </label>
        )}
        <button
          className="primary"
          onClick={() => (away ? open((rows[0] || all[0]).area) : simulate())}
        >
          {away ? "Review priority process" : "Simulate absence"}{" "}
          <ArrowRight size={16} />
        </button>
      </div>
      <div className="cm-stats">
        {states.map(({ key, title, Icon }) => {
          const count = all.filter((r) => r.state === key).length;
          return (
            <button
              key={key}
              data-kind={key}
              disabled={!count}
              aria-pressed={filter === key}
              onClick={() => {
                setFilter(filter === key ? "" : key);
                setStart(0);
              }}
            >
              <Icon size={19} />
              <span>{title}</span>
              <strong>{count}</strong>
            </button>
          );
        })}
      </div>
      <div className="panel cm-board">
        <div className="cm-caption" aria-live="polite">
          <Network size={17} /> {all.length}{" "}
          {all.length === 1 ? "process" : "processes"} ·{" "}
          {all.reduce((n, r) => n + r.owned, 0)} completed tickets
          {filter && (
            <button
              className="reset-filters"
              onClick={() => {
                setFilter("");
                setStart(0);
              }}
            >
              Show all
            </button>
          )}
          {rows.length > 4 && (
            <div className="cm-pages">
              <button
                aria-label="Previous processes"
                disabled={!start}
                onClick={() => setStart(start - 4)}
              >
                <ChevronLeft size={18} />
              </button>
              {start + 1}–{start + shown.length} / {rows.length}
              <button
                aria-label="Next processes"
                disabled={start + 4 >= rows.length}
                onClick={() => setStart(start + 4)}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          )}
        </div>
        <div className="cm-canvas">
          <div className="cm-hub">
            <span className="eyebrow">{away ? "Away" : "Assigned to"}</span>
            <Badge person={person} />
            {partner && <Badge person={partner} />}
          </div>
          <svg
            className="cm-wires"
            aria-hidden="true"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            {shown.map((r, i) => {
              const y = ((i + 0.5) * 100) / shown.length;
              return (
                <path
                  data-kind={r.state}
                  key={r.area.id}
                  d={`M0 50 C52 50 48 ${y} 100 ${y}`}
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}
          </svg>
          <div className="cm-rows">
            {shown.map(({ area, owned, candidate, others, state }) => (
              <div className="cm-row" key={area.id} data-kind={state}>
                <button
                  className="cm-process"
                  onClick={() => open(area)}
                  title={area.area}
                >
                  <b>{area.area}</b>
                  <small>
                    {owned} of {area.items.length} tickets
                  </small>
                  <span className="cm-bar">
                    <i
                      style={{ width: (100 * owned) / area.items.length + "%" }}
                    />
                  </span>
                </button>
                <div className="cm-edge" />
                <button className="cm-target" onClick={() => open(area)}>
                  <span>{states.find((s) => s.key === state)?.title}</span>
                  <b title={candidate?.name}>
                    {candidate?.name || "Review handover"}
                  </b>
                  <small>
                    {state === "review" && others.length > 1
                      ? "+" + (others.length - 1) + " other assignees"
                      : "View evidence"}{" "}
                    ↗
                  </small>
                </button>
              </div>
            ))}
          </div>
        </div>
        <p className="cm-note">
          {away ? "This scenario leaves Jira unchanged. " : ""}The map uses
          completed assignments and your recorded practice runs. A past
          assignment alone cannot confirm readiness.
        </p>
      </div>
    </section>
  );
}
