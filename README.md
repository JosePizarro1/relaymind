<div align="center">

# RelayMind

**People move on. Knowledge stays.**

Find fragile processes in Jira, interview the owner, and check whether a teammate can take over.

![Forge](https://img.shields.io/badge/Atlassian-Forge-0052CC?style=flat-square&logo=atlassian&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-18-183153?style=flat-square&logo=react)
![Rovo](https://img.shields.io/badge/Rovo-Agent-6554C0?style=flat-square)
![Prototype](https://img.shields.io/badge/Codegeist_2026-Prototype-087F72?style=flat-square)

[Quick start](#quick-start) · [How it works](#how-it-works) · [Instalación en español](INICIO.md) · [Live checklist](docs/PITCH.md) · [Delivery plan](docs/ROADMAP.md)


</div>

## Could the team run payroll tomorrow if the owner were away?

A ticket history can flag a concentration of work. It cannot tell you whether a colleague can repeat it. RelayMind connects those two questions with a guided handover and a practice record.

| Discover | Prepare | Verify |
| --- | --- | --- |
| See who handled recent tickets and inspect the underlying issues. | Simulate an absence, choose a backup and capture the steps with a process owner. | Have the backup run a safe exercise. Record the outcome and revisit the same scenario. |

## Explore the source

[React dashboard](ui/app.tsx) · [Blind rehearsal](ui/Drill.tsx) · [Risk engine](src/model.ts) · [Forge backend](src/index.ts) · [Rovo configuration](manifest.yml) · [Tests](tests/)

## Quick start

Use Node.js 22 or 24 and an Atlassian account with permission to install Forge apps on a Jira Cloud site.

```sh
npm ci
npm run jira
```

The interactive setup verifies the code, runs Forge CLI 16.1.0 through npm, signs in, registers a new app only when the manifest still has the placeholder, and deploys to development. Enter a Jira Cloud domain or press Enter to use a real Atlassian-hosted developer site. Review the requested permissions. Keep your registered manifest ID for later updates.

## How it works

| Jira entry point | Behavior |
| --- | --- |
| Apps → RelayMind | Choose a suggested project or enter a key. Inspect seven signals and check the sample size. |
| Project → RelayMind | Load completed work for the current project. |
| Issue → RelayMind | Inspect related tickets, open Rovo Coach, check dependencies and find guides. |

**Try a handover.** Open a process and select **Start handover**. Interview the owner with Rovo and confirm saving the answers and the generated operating guide. Select **Refresh draft → Review guide**. Compare the source responses with the proposed steps and select **Use guide in editor**. Correct any errors before approval. Choose a partner and save the approved guide. **Download guide only** exports the reviewed instructions without attached ticket lists or practice notes. **Prepare Jira task** shows the assignment before you confirm. Record evidence only after an independent run.

The UI requires Forge. The only build output is the hosted Custom UI resource in `static/app`. Unit tests use isolated data from `tests/`. No sample tickets are bundled in the app.

```mermaid
flowchart TD
  A[Jira completed tickets] --> B[Risk analysis]
  B --> C[Absence scenarios]
  B --> D[Rovo Coach]
  D -->|Manual review| E[Private handover]
  C --> E
  E --> F[Witnessed practice]
  F --> G[Coverage review]
  E -->|Confirm| H[Optional Confluence page]
```

[Scoring and limits](docs/DESIGN.md) · [Forge setup](INICIO.md) · [Live tests](docs/PITCH.md)

Local checks run with `npm run verify`. Authenticated installation, Rovo access and optional Confluence publishing must be checked on your site.
