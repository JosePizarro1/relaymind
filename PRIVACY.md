# RelayMind privacy notice

Effective 15 December 2026 · Forge evaluation release

RelayMind is a Jira app operated by José Pizarro Rabanal (RelayMind). This notice covers the app and its optional Atlassian integrations. Use an authorized test site with non-sensitive data for evaluation.

## What the app uses

- **Project analysis.** RelayMind reads Jira project and issue identifiers, summaries, components, issue types, priorities, assignments, display names, account IDs, time spent and issue links. It reviews up to 100 recently updated completed issues per scan to identify assignment concentration and possible gaps in coverage.
- **Monitoring.** For watched projects, scheduled checks and Jira events run under the app's identity. They calculate coverage signals. Interactive results are checked using the viewer's Jira access and personal plans. The app uses hashed identifiers to associate preferences and alert history with an account. Hashes can still be linked to records.
- **Interviews and guides.** When used, RelayMind Coach in Rovo can access ticket descriptions, comments, resolution details and related work. It can use Teamwork Graph for dependencies and search accessible Confluence content. Rovo processes prompts and generates suggestions through Atlassian. Review suggestions before saving. Do not enter credentials, confidential case material or sensitive personal data.
- **Practice and sharing.** A handover can contain a backup's name and account ID, answers, documentation status, approvals, verification and practice notes. Creating a Jira practice task or copying a guide to Confluence puts the content under the destination's access and retention rules. Exported files are controlled by whoever downloads them.

## Storage, access and retention

RelayMind uses Atlassian Forge hosted storage, scoped to the installation. The app separates personal drafts and plans by account. It does not operate a separate advertising or analytics service or sell personal data. Atlassian processes hosted data and operational logs under its own terms. See [Atlassian privacy information](https://www.atlassian.com/legal/privacy-policy).

| Record | Retention in RelayMind |
| --- | --- |
| Confirmed Rovo interview | Latest saved answers and proposed guide per user, project and process, with a 30-day expiry. This is separate from Rovo's chat history. |
| Saved handover and practice evidence | No automatic expiry. A saved plan can outlast the interview from which it was created. |
| Monitoring | Preferences and read states persist until changed or removed. Stopping monitoring removes that subscription and its read history. Background signal snapshots expire after two days unless refreshed. |
| Duplicate prevention | Pending write markers expire after ten minutes. Successful Confluence receipts expire after one day. Jira practice task references have no automatic expiry. |

Uninstalling does not remove exported copies, Jira tasks or Confluence pages. Atlassian describes its [post-uninstall storage retention](https://developer.atlassian.com/platform/forge/recover-app-installation/). Your organization controls its Jira and Confluence sites.

## Questions and requests

Contact your site administrator for access, correction, deletion or restrictions. For app-specific help, contact the maintainer via [RelayMind support](https://github.com/JosePizarro1/relaymind/issues) and request a private follow-up through your administrator. **GitHub issues are public.** Never post account identifiers, site URLs, ticket details, interview content or secrets there. We may need to verify authority and identify the installation before acting. Applicable privacy rights depend on your location. Material revisions will be reflected on this page.
