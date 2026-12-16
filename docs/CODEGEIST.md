# RelayMind | Codegeist 2026

**Proposed category** · Apps for Business Teams  
**Bonus to consider** · Best Agents

## Project description

When a support specialist goes on leave, the ticket queue shows what they finished. It rarely explains how someone else could repeat the work. RelayMind helps a team lead identify concentrated assignments, interview the person who handled the work and prepare a backup.

RelayMind runs on Forge inside Jira. It groups up to 100 recently updated, completed tickets the viewer can access. A lead can inspect the underlying issues, explore blocking links and check what would happen if one or two people were unavailable. Assignment history is a starting point for an interview. It cannot establish expertise or prove that a backup is ready.

RelayMind Coach uses Rovo to ask about a real case, turn the answers into an operating guide and save a private draft after confirmation. The team can review the guide and record a witnessed practice run separately. Creating a document alone does not establish coverage.

## Test instructions for judges

1. As a site administrator, follow the installation link supplied in the submission. Select a Jira Cloud test site and review the requested permissions. Use an account with access to the test project. Rovo must be enabled for the interview. The core Jira review can run without Confluence.
2. Choose a project with completed, assigned issues. For meaningful comparisons, include several issues in the same component or issue type. A visible Blocks link enables the optional dependency walkthrough.
3. In Jira, choose **Apps → RelayMind**, enter the project key and select **Scan Jira**. Compare **Assignment share** with **Review evidence**. The denominator excludes unassigned tickets. Smaller groups can have limited evidence.
4. Optionally select **Monitor** for this test project. Reopen RelayMind from Apps. The most recently monitored accessible project opens automatically. Expand unread alerts to inspect their source processes. A small sample is a prompt for review. Stop monitoring with the × beside the project.
5. Choose **What if** and select an assignee. Check which processes depend on that person. The scenario does not reassign work.
6. Open a process and select **Dependencies** for its source issue or **Latest linked case** for a project-wide example. Use **Explore** to inspect the opposite direction. Jira supplies the link direction. Only claim Graph confirmation where a Graph match is displayed.
7. Select **Interview with Rovo**. Answer using non-sensitive test information. Ask the coach to recap the guide. Confirm saving only after review. In the handover editor, refresh the draft and compare it with the interview. Reload and return using the same Jira account.
8. Review **Handovers**. Leave publishing and task creation untouched unless using an authorized test location. Do not record a successful practice run unless someone actually performed it.

## Video plan · 3 minutes 40 seconds

| Time | On screen | Narration |
| --- | --- | --- |
| 0:00–0:20 | Start on the Jira project | “A teammate goes on leave tomorrow. Which work depends on them, and who could take it over?” |
| 0:20–0:55 | Scan a project. Open the highest-priority process and one source ticket. | “These are completed tickets I can access. The distribution tells me where to ask questions. It cannot tell me who else knows the procedure.” |
| 0:55–1:25 | Select an assignee in What if. Follow an existing blocking link. | “I can check who might need cover and see which other work depends on this case. The source appears beside each link.” |
| 1:25–2:35 | Show the Coach reading a case. Answer its questions and review the draft. | “The ticket describes the outcome. The expert adds the missing steps, what to check and what to do if something goes wrong.” |
| 2:35–3:10 | Confirm a private save, reload and recover the draft. | “The answers stay available to the same Jira user. I can review the guide before I share anything.” |
| 3:10–3:40 | Show the practice controls and the current coverage state. | “A guide is only the first step. The backup still needs to demonstrate that they can do the work.” |

## Release checks

- Verify a fresh installation from the distribution link in a second authorized test site.
- Use a second account to check issue visibility and draft isolation.
- Record the installed app using authorized demo data. Hide personal identifiers, site details and private notes. Check the final cut against the actual behavior.
- Supply the public YouTube URL and the installation link privately in the Devpost form. Keep the installation link out of this repository.
- Review the [official rules](https://codegeist2026.devpost.com/rules) and [Forge distribution guide](https://developer.atlassian.com/platform/forge/distribute-your-apps/) before submitting.
