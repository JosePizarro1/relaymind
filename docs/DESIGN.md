# Evidence and boundaries

## Scoring

Group completed issues by first component, falling back to issue type. Within each group, ignore unassigned tickets in the share denominator. Zero assigned tickets means unknown. The top assignee is a starting point for discussion. Equal counts break ties by account ID.

Fewer than five assignments leave the group unscored. Five to nine cap the score at 74. Starting at ten, critical status is possible. Each contribution rounds to the nearest point. Unobserved signals add zero, so missing data can understate exposure.

| Signal | Maximum points | Interpretation |
| --- | --- | --- |
| Assignment share | 25 | Fraction assigned to the leading account |
| Sole responsibility | 20 | One assignee and no witnessed backup |
| Effort | 15 | Fraction of positive work logs totaling at least eight hours per issue |
| Guide gap | 15 | Reviewer explicitly confirmed missing documentation |
| Dependencies | 10 | Fraction with outward Blocks or Bloquea links |
| High priority | 10 | Fraction with recognized high or critical priority names in English or Spanish |
| Missing practice | 5 | No witnessed independent run by a distinct partner |

Fractions use assigned issues with the relevant field available. Logged time approximates effort. Custom priority and link names may be missed. Dependency links describe work, not who asked for help. A page search is never proof of coverage. A witnessed run removes at most 25 points before capping.

Critical begins at 75, Watch at 50. Weights are provisional design choices. The score is neither calibrated nor predictive. A small sample, bulk reassignment, a shared queue or a misleading component can distort the score. Investigate the source tickets before taking action.

The simulation checks one or two concurrent absences. A process is exposed when it has work assigned to the absent person and neither another observed assignee nor a recorded backup. Other assignees may lack the necessary skills. A verified backup need not have prior tickets in that process. The tool records a reviewer's statement, without identity verification of the partner or automatic testing.

## Data path

- A Jira global page calls Forge resolvers. The project key is restricted before JQL interpolation. Jira requests run as the viewer. Only the latest 100 visible completed tickets by update date are scanned. There is no scheduled crawl.
- KVS keys hash the account ID, project, group name and leading account. The installation and environment isolate the store. A changed lead or renamed group can make an old record inaccessible. Multiple edits use last write wins. Retention, deletion UI and revalidation deadlines are outstanding.
- Rovo Coach receives a baseline with up to 12 groups and five example keys per group. The case reader can retrieve a visible issue summary, resolution label, 1,600 description characters and up to three 600-character comments from the returned window. The agent compares cases during the interview. The dashboard still groups by Jira fields. Private practice data is excluded. After confirmation, the Rovo action stores three answer summaries and a separate Rovo operating guide per viewer, project and group in Forge KVS for 30 days. It checks Jira access again on retrieval. The private draft excludes the chat transcript. Importing answers resets approval, documentation status and practice evidence in the editor. Saving the handover is a separate, persistent action.
- Publishing uses a deliberate confirmation, a numeric space ID and the viewer's Confluence rights. It creates a new current page using escaped answers. The title includes the process and an issue key. Confirm the target audience before publishing. Check the space after a timeout to avoid duplicates.
- Markdown exports include summaries and practice evidence. Use synthetic, non-sensitive data. Never include credentials or personal assessments.
- RelayMind displays up to eight Jira blocking links. It checks Graph IDs first by blocking relationship, then by generic link and up to two reverse lookups. Generic matches require a visible Jira blocking link. The coverage count includes all visible Jira blocking links. The optional Confluence search returns up to five candidate pages. Neither call changes the score automatically.
- Practice tasks require an approved guide and a visible partner. The viewer confirms creation and assignment in a project supporting Task or Tarea. Only the process name and generic instructions go to Jira. For each viewer, a matching plan and partner reuse the saved task key. Check Jira manually after a timeout before retrying. A pending lock expires after ten minutes.

## Interview delivery

The save action uses the authenticated Jira viewer when Forge omits the account from the action context. It ignores identity fields supplied by the model. Only the account ID is used for draft isolation. The interview form checks for a saved guide every 15 seconds for up to ten minutes after opening Rovo, skipping hidden tabs. Refresh draft also works manually. Review a new guide before importing it into the editor.

Dependency lookups use the Jira issue ARI including site and numeric issue ID. Jira blocking links are a labeled fallback if the Graph request fails or omits known links. Confluence needs a separate connection on the same site.

An interview guide can also be copied to Confluence as an unpublished draft after review of the exact source version. The copy follows Confluence retention. It contains the source key and the three guide sections. Publishing an approved handover creates a separate current page. The editor never promotes an unreviewed interview directly to a published page. Successful identical requests from the same user reuse the page ID for one day. Check Confluence before retrying an uncertain write.

## Project monitoring

Scan a project and choose **Monitor** to add it to a private list of up to five projects. The global page opens the most recently added accessible project automatically. A project page uses its Jira context first. Use the × next to a project to stop monitoring it, including when access has been revoked.

Jira issue create, update and delete events request a background check. Checks within one minute of a successful check are skipped. An hourly sweep covers up to 25 subscriptions per invocation and resumes from a cursor on larger installations. The Forge app reads up to 100 recently updated completed issues. Its two-day cache contains hashed risk identifiers and operational metadata. The cache does not contain names, ticket text or guides. A resolved risk that recurs between visits can become unread again if both transitions are observed.

The monitoring panel refreshes on opening, returning to the tab and every three minutes while visible. It reads Jira again as the viewer and applies that viewer's private plans. Critical scores and single-assignee processes without a confirmed backup appear as in-app alerts. Limited samples are labeled. Marking an alert read does not verify a backup or edit Jira. The main analysis remains a snapshot until the project is opened or refreshed. No email or chat messages are sent.
