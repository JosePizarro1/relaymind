<div align="center">

# RelayMind

**People move on. Knowledge stays.**

Find fragile processes in Jira, interview the owner, and check whether a teammate can take over.

![Forge](https://img.shields.io/badge/Atlassian-Forge-0052CC?style=flat-square&logo=atlassian&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-18-183153?style=flat-square&logo=react)
![Rovo](https://img.shields.io/badge/Rovo-Agent-6554C0?style=flat-square)
![Prototype](https://img.shields.io/badge/Codegeist_2026-Prototype-087F72?style=flat-square)

[Quick start](#quick-start) · [Try the scenario](#try-the-scenario) · [How it works](#how-it-works) · [Instalación en español](INICIO.md) · [Demo script](docs/PITCH.md)

<img src="docs/overview.png" width="100%" alt="RelayMind dashboard showing two critical processes and the six payment recovery tickets assigned to Maya Chen" />

</div>

## Could the team run payroll tomorrow if the owner were away?

A ticket history can flag a concentration of work. It cannot tell you whether a colleague can repeat it. RelayMind connects those two questions with a guided handover and a practice record.

| Discover | Prepare | Verify |
| --- | --- | --- |
| See who handled recent tickets and inspect the underlying issues. | Simulate an absence, choose a backup and capture the steps with a process owner. | Have the backup run a safe exercise. Record the outcome and revisit the same scenario. |

## Explore the source

[React dashboard](ui/app.tsx) · [Blind rehearsal](ui/Drill.tsx) · [Risk engine](src/model.ts) · [Forge backend](src/index.ts) · [Rovo configuration](manifest.yml) · [Tests](tests/)

## Quick start

Use Node.js 22 or 24 and npm. No Atlassian account is needed for the sample.

```sh
npm ci
npm run verify
```

Open **DEMO.html** in your browser. The build produces a standalone demo and a separate Forge Custom UI bundle in `static/app`. The demo runs offline with fictional data. No API keys are needed.

## Where it appears in Jira

Open **JIRA-PREVIEW.html** after building for an interactive offline walkthrough. Its illustrative shell uses a simulated bridge. The actual Forge resource uses the Atlassian bridge. No browser extension is required.

| Entry point | What opens |
| --- | --- |
| Apps → RelayMind | Choose a project key or explore sample data. |
| Project → RelayMind | Scan the active project using its Jira context. |
| Issue → RelayMind | Check process coverage and open related tickets. |

Run `python tests/preview.py` to check all three simulated entry points. An authenticated smoke test in Jira is still required.

## Try the scenario

1. Select **Simulate absence** for Maya Chen. Payment recovery has six assigned tickets and no second observed assignee.
2. Open **Review priority process → Start handover → Use sample interview**. Review the three sample answers and tick the review box.
3. For this fictional exercise, enter “Leo reconciled the sample ledger without a duplicate entry” and attest to the run. Select **Save handover**.
4. Select **Repeat absence simulation**. The uncovered count for Maya drops from one to zero. Export the guide from **Handovers**.

> The score moves from **100 to 55** in this example. The original workload concentration remains visible. The change reflects a human attestation, not an independently measured probability or an employee evaluation.

## How it works

```mermaid
flowchart TD
  A[Jira completed tickets] --> B[Assignment evidence]
  B --> C[Absence simulation]
  B --> D[Rovo interview coach]
  C --> E[Private handover]
  D -->|Manual review| E
  E --> F{Witnessed drill}
  F -->|Needs practice| E
  F -->|Recorded| G[Recalculate coverage]
  E -->|Explicit approval| H[Confluence guide]
```

| Capability | Local demo | Forge integration |
| --- | --- | --- |
| Risk analysis and simulation | 31 example tickets | Up to 100 visible completed issues per scan |
| Private handover | Browser storage | Forge KVS per account, project and process |
| Interview | Editable sample answers | Rovo agent with read-only Jira action |
| Guide | Markdown download | Optional Confluence page after confirmation |

**Validation status** · Local TypeScript checks, model and mocked resolver tests, browser walkthrough and manifest schema validation. Live installation, consent, Rovo credits, cross-product permissions and judge access require a connected Atlassian site.

### Engineering notes

- [Scoring, privacy and limitations](docs/DESIGN.md)
- [Forge setup and acceptance checklist](INICIO.md)
- [Development handoff](AGENTS.md)
- [Atlassian Forge documentation](https://developer.atlassian.com/platform/forge/)

Run `npm test` for the model and resolver tests. For the optional browser test, install Python Playwright and Chromium, then run `python tests/browser.py` after building. The test uses an isolated browser profile and synthetic data.

Built as a Business Teams prototype for [Codegeist 2026](https://codegeist2026.devpost.com/).
