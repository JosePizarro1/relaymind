import React from "react";
import { Bell, BellRing, X } from "lucide-react";
import { call } from "./Tools";

type Status = {
  count: number;
  background: string;
  alerts: {
    token: string;
    id: string;
    area: string;
    kind: string;
    assigned: number;
  }[];
};
export function Monitor({
  projects,
  active,
  busy,
  select,
  stop,
  revision,
}: {
  projects: string[];
  active: string;
  busy: boolean;
  select: (p: string, id?: string) => void;
  stop: (p: string) => void;
  revision: number;
}) {
  const [states, set] = React.useState<Record<string, Status | null>>({});
  const [problem, report] = React.useState("");
  const [reading, read] = React.useState(false);
  const [tick, refresh] = React.useReducer((n) => n + 1, 0);
  React.useEffect(() => {
    const onVisible = () => {
      if (!document.hidden) refresh();
    };
    const timer = window.setInterval(onVisible, 180000);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  React.useEffect(() => {
    if (reading) return;
    let ignore = false;
    async function update() {
      for (const project of projects) {
        if (ignore) return;
        let value: Status | null = null;
        try {
          value = await call<Status>("monitorStatus", { project });
        } catch {}
        if (!ignore) set((prev) => ({ ...prev, [project]: value }));
      }
    }
    void update();
    return () => {
      ignore = true;
    };
  }, [projects, tick, revision, reading]);
  async function dismiss(project: string, status: Status) {
    read(true);
    report("");
    try {
      const response = await call<Status>("monitorStatus", {
        project,
        review: status.alerts.map((s) => s.token),
      });
      set((prev) => ({ ...prev, [project]: response }));
    } catch {
      report("Could not mark alerts as read. Check project access.");
    } finally {
      read(false);
    }
  }
  return (
    <section className="watch-panel" aria-label="Project monitoring">
      <div className="watch-head">
        <b>
          <Bell size={15} /> Monitoring
        </b>
        <small>Hourly checks & Jira events</small>
      </div>
      {projects.map((p) => {
        const state = states[p];
        return (
          <div key={p} className="watch-line">
            <button
              className="watch-key"
              aria-pressed={p === active}
              disabled={busy}
              onClick={() => select(p)}
            >
              {p}
            </button>
            <span
              className="muted"
              title="Completed tickets and background check status"
            >
              {state === null
                ? "Unavailable · check access"
                : !state
                  ? "Checking…"
                  : state.count + " tickets · " + state.background}
            </span>
            {state && state.alerts.length > 0 ? (
              <details>
                <summary>
                  <BellRing size={14} /> {state.alerts.length} unread
                </summary>
                <div>
                  {state.alerts.map((s) => (
                    <button
                      key={s.token}
                      disabled={busy}
                      onClick={() => select(p, s.id)}
                    >
                      <b>{s.area}</b>
                      <small>
                        {s.kind} · {s.assigned} assigned
                        {s.assigned < 5 ? " · Limited sample" : ""}
                      </small>
                    </button>
                  ))}
                  <button
                    disabled={busy || reading}
                    onClick={() => dismiss(p, state)}
                  >
                    Mark all shown as read
                  </button>
                </div>
              </details>
            ) : (
              state && <small>No unread alerts</small>
            )}
            <button
              className="watch-remove"
              title={"Stop monitoring " + p}
              aria-label={"Stop monitoring " + p}
              disabled={busy || reading}
              onClick={() => stop(p)}
            >
              <X size={16} />
            </button>
          </div>
        );
      })}
      {problem && <p role="alert">{problem}</p>}
    </section>
  );
}
