# Tasks

TDD: the failing test first in each group. Developers run only the touched spec files (`bun test <files>`, targeted e2e headless) and `bun run lint` (zero warnings); QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. Never open a real IDE or editor: unit tests stub the opener and `fetch`; the D1 probe runs only in headless Chrome for Testing, which has no protocol handler, and never on the user's branded Chrome. Never assert DOM elements with `toBe`/`toEqual`. No new dependency, permission or manifest change. Runs after `dev-server-class-locate` and `codebase-audit-fixes`. Commit each finished task.

## 1. Finding 1: reproduce first

- [x] 1.1 Guard page on the fixture servers (design D1; a route or a `public/` page of each fixture, rebuilt before e2e) with a `preventDefault` `beforeunload` that records its calls.
- [x] 1.2 E2E probe in real headless DevTools, `chrome.tabs.update` not stubbed: click the page, Open in editor with the VS Code preset for `counter` (v1, first) and `user-card` (v2); listen for the `beforeunload` dialog, read the guard calls, the URL and the page count after 2 s. Repeat while paused at a breakpoint (then resume) and for a console link through the link handler. Record every answer and the Chrome version in design Results.
- [x] 1.3 Outcome A (D2): keep the code, turn the probe into the "Page with a Leave site guard" e2e, record in `docs/team/architecture.md`. Outcome B (D3): failing unit test for the shared opener, implement the first way that passes the probe on both surfaces, the probe becomes the e2e, the round 44 "Two opens in real DevTools" e2e (page count unchanged) stays green; record the way and why in Results and `docs/team/architecture.md`. A way that needs a new permission is not built; it goes back to the user.

## 2. Findings 2 to 4

- [x] 2.1 Finding 2: failing unit tests for "Sent … to VS Code/Zed/your editor. If nothing opens, check that … is installed." and the JetBrains confirmed "Opened"; then D4 with the `shortcut:` comments in `editor-link.ts` and `link-handler.ts`; update the e2e that expects "Opened … in Zed".
- [x] 2.2 Finding 3: failing unit tests for both JetBrains messages with the project name (saved root and detected dev-server root), then D5; the "could not find" check stays.
- [x] 2.3 Finding 4: failing tests (link handler makes one request with the IDE closed; Open in editor still names the IDE on 63344), then D6.

## 3. Docs and check

- [x] 3.1 Guide "Open in editor" and the Antora editor page: the "Sent … to" wording and why, the JetBrains message with both causes, the guard result (and the new way if outcome B); docs screenshots if a shown message changed.
- [x] 3.2 Fill design Results; sync the delta specs into `openspec/specs`; `openspec validate editor-handoff-audit --strict`.
- [x] 3.3 Manual checklist line for QA: in branded Chrome with VS Code installed, Open in editor with the VS Code preset on a page with a "Leave site?" guard, normally and paused at a breakpoint: no prompt from the page, VS Code opens, the app tab stays and no empty tab is left.
