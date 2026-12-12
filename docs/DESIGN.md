# Evidence and boundaries

## Scoring

Group completed issues by first component, falling back to issue type. Within each group, ignore unassigned tickets in the share denominator. Zero assigned tickets means unknown. The top assignee is a starting point for discussion. Equal counts break ties by account ID.

| Signal | Points |
| --- | --- |
| Top assignee share | Round 60 × share |
| Only one assignee | +25 |
| At least three assigned tickets | +15 |
| Reviewed instructions, distinct backup and witnessed practice with notes | −45 |

Floor at zero. Critical begins at 75, Watch at 50. Weights are provisional design choices. The score is neither calibrated nor predictive. A small sample, bulk reassignment, a shared queue or a misleading component can distort the score. Investigate the source tickets before taking action.

The simulation checks one or two concurrent absences. A process is exposed when it has work assigned to the absent person and neither another observed assignee nor a recorded backup. Other assignees may lack the necessary skills. A verified backup need not have prior tickets in that process. The tool records a reviewer's statement, without identity verification of the partner or automatic testing.

## Data path

- A Jira global page calls Forge resolvers. The project key is restricted before JQL interpolation. Jira requests run as the viewer. Only the latest 100 visible completed tickets by update date are scanned. There is no scheduled crawl.
- KVS keys hash the account ID, project, group name and leading account. The installation and environment isolate the store. A changed lead or renamed group can make an old record inaccessible. Multiple edits use last write wins. Retention, deletion UI and revalidation deadlines are outstanding.
- Rovo Coach receives a baseline with up to 12 groups and five example keys per group. Private practice data is excluded. Copy the reviewed answers into the form manually. The standalone file never calls an AI service.
- Publishing uses a deliberate confirmation, a numeric space ID and the viewer's Confluence rights. It creates a new current page using escaped answers. The title includes the process and an issue key. Confirm the target audience before publishing. Check the space after a timeout to avoid duplicates.
- The offline sample persists locally where the browser permits file storage. Reset only clears the sample records. Markdown exports include summaries and practice evidence. Use synthetic, non-sensitive data. Never include credentials or personal assessments.
- Teamwork Graph, Bitbucket, automated knowledge extraction, multi-user sign-off and automatic Jira task creation are outside this prototype.
