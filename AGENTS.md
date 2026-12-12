# RelayMind contributor notes

Read INICIO.md and docs/DESIGN.md first. Keep product UI and public-facing documentation in English. Explain setup to José in Spanish.

- src/model.ts owns the score, guide format and absence logic. Cover changes in tests/core.test.ts.
- src/index.ts contains Jira and Confluence calls, private KVS and the Rovo action. Keep user authorization and manual publishing. tests/resolvers.test.ts uses mocked services.
- ui/app.tsx and ui/style.css power both builds. LOCAL is injected during compilation. Edit sources only.
- Run npm ci and npm run verify. Run python tests/browser.py with Playwright Chromium after UI changes. Set CHROMIUM to an executable path if needed.
- Keep ZIPs, generated bundles, node_modules, tokens and real customer data out of Git. Preserve the local Forge registration ID.
- Next milestone is authenticated validation. Check installation consent, Jira, Rovo, persistence and Confluence independently. Track actual failures. No live deployment or contest submission has been verified.
