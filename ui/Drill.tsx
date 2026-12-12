import React, { useState } from "react";
import { Plan, questions } from "../src/model";
export function Drill({
  plan,
  area,
  record,
}: {
  plan: Plan;
  area: string;
  record: (text: string) => void;
}) {
  const [phase, setPhase] = useState<"idle" | "practice" | "review">("idle");
  const [responses, setResponses] = useState(["", "", ""]);
  const [passed, setPassed] = useState([false, false, false]);
  const count = passed.filter(Boolean).length;
  function reset() {
    setResponses(["", "", ""]);
    setPassed([false, false, false]);
    setPhase("idle");
  }
  if (phase === "idle")
    return (
      <aside>
        <h3>Can the backup explain the process?</h3>
        <p>
          Hide the guide for a three-question rehearsal on this device. A
          reviewer compares answers. This exercise alone does not verify a live
          run.
        </p>
        <button
          className="btn mt-3"
          disabled={!plan.backup.id}
          onClick={() => setPhase("practice")}
        >
          Start blind rehearsal
        </button>
      </aside>
    );
  return (
    <div
      className="fixed inset-0 z-30 bg-slate-50 overflow-auto p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Rehearsal"
    >
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-5">
          <span className="eyebrow">REHEARSAL · {plan.backup.name}</span>
          <button className="btn" onClick={reset}>
            Discard rehearsal
          </button>
        </div>
        <h2>{area}</h2>
        <p>
          {phase === "practice"
            ? "Explain the steps from memory. Use fictional examples and omit secrets."
            : "Reviewer: compare each answer with the guide and mark demonstrated steps."}
        </p>
        {questions.map((q, i) => (
          <section key={q} className="panel mt-4 p-4 break-words">
            <b>
              {i + 1}. {q}
            </b>
            {phase === "practice" ? (
              <textarea
                autoFocus={i === 0}
                aria-label={"Response " + (i + 1)}
                value={responses[i]}
                maxLength={600}
                onChange={(e) =>
                  setResponses(
                    responses.map((s, j) => (i === j ? e.target.value : s)),
                  )
                }
              />
            ) : (
              <>
                <p>Partner response</p>
                <div>{responses[i]}</div>
                <aside className="mt-3">
                  <b>Reviewed guide</b>
                  <div>{plan.answers[i]}</div>
                </aside>
                <label>
                  <input
                    type="checkbox"
                    checked={passed[i]}
                    onChange={(e) =>
                      setPassed(
                        passed.map((v, j) => (i === j ? e.target.checked : v)),
                      )
                    }
                  />{" "}
                  Step {i + 1} demonstrated
                </label>
              </>
            )}
          </section>
        ))}
        {phase === "practice" ? (
          <button
            className="primary my-5"
            disabled={responses.some((x) => x.trim().length < 12)}
            onClick={() => {
              setPhase("review");
              document
                .querySelector('[aria-label="Rehearsal"]')
                ?.scrollTo(0, 0);
            }}
          >
            Compare answers · 12+ characters each
          </button>
        ) : (
          <>
            <p>
              {count}/3 demonstrated. Only this result and the remaining topics
              will be added to the draft. Responses are discarded.
            </p>
            <button
              className="primary my-5"
              onClick={() => {
                record(
                  "Rehearsal: " +
                    count +
                    "/3 demonstrated." +
                    (count < 3
                      ? " Revisit: " +
                        ["inputs", "execution", "recovery"]
                          .filter((_, i) => !passed[i])
                          .join(", ") +
                        "."
                      : ""),
                );
                reset();
              }}
            >
              Record rehearsal
            </button>
          </>
        )}
      </div>
    </div>
  );
}
