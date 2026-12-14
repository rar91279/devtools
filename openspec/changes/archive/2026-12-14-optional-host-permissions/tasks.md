# Tasks

TDD: the failing test first in each group. Re-grep every line reference before editing. Developers run only the touched spec files (`bun test <files>`, targeted e2e) and `bun run lint` (zero warnings); QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181; rebuild a changed fixture before e2e. Never assert DOM elements with `toBe`/`toEqual`. Pre-hook unchanged (3753 bytes, at most 3840); `package.json` unchanged; no new dependency; no `chrome.debugger`; no new required permission (only the user-approved move to `optional_host_permissions`). Never a git worktree. Aurelia 1 first where a check runs on a fixture. Commit each finished group.

## 1. Spike (stop rule)

- [x] 1.1 On a scratch build with D1: in the headless test profile, check that (a) the panel's click handler can call `chrome.permissions.request` (gesture accepted), (b) `inspectedWindow.eval` and `getResources` still work on `http://aurelia.test:4173/` without any grant, (c) an external map fetch from the panel fails without the grant and succeeds with it, and (d) which of D7 (a)-(c) grants the permission headless. Record the outcome in `design.md`. If (a) or (b) fails: stop, keep the manifest, and report to the Project Owner.

## 2. Manifest and docs

- [x] 2.1 Failing unit tests (`tests/release-files.spec.ts`): the manifest has exactly the D1 lists; the listing table covers `optional_host_permissions` with an "Asked" column; the privacy policy names no undeclared permission.
- [x] 2.2 D1 in `manifest.json`; D6 in `docs/store/listing.md`, `PRIVACY_POLICY.md`, `docs/team/architecture.md`; 2.1 passes.

## 3. Asking from the click

- [x] 3.1 (not built by user decision (2026-12-14, "keep host permissions as built"): spike (c) found that Chrome counts the content scripts' `<all_urls>` match as site access for the extension pages, so a request would gate nothing; see design Results) Failing unit tests (`src/shared/site-access.ts`): `originPattern` for `https://shop.example/app`, `http://localhost:4173/`, `http://127.0.0.1:8080/`, `file:///C:/app/index.html`, `chrome://x`; `askAccess` answers `false` on a rejection.
- [x] 3.2 (not built by user decision (2026-12-14, "keep host permissions as built"): spike (c) found that Chrome counts the content scripts' `<all_urls>` match as site access for the extension pages, so a request would gate nothing;) D2; 3.1 passes.
- [x] 3.3 (not built by user decision (2026-12-14, "keep host permissions as built"): spike (c) found that Chrome counts the content scripts' `<all_urls>` match as site access for the extension pages, so a request would gate nothing;) Failing unit tests: Open in editor, Open in Sources and Open template call `chrome.permissions.request` synchronously in the click for another host (spy checked before the first `await` resolves), not for localhost; the link handler never calls it.
- [x] 3.4 (not built by user decision (2026-12-14, "keep host permissions as built"): spike (c) found that Chrome counts the content scripts' `<all_urls>` match as site access for the extension pages, so a request would gate nothing;) D3 in `src/sidebar/editor-opener.ts` and its callers; 3.3 passes.

## 4. Notices

- [x] 4.1 (not built by user decision (2026-12-14, "keep host permissions as built"): spike (c) found that Chrome counts the content scripts' `<all_urls>` match as site access for the extension pages, so a request would gate nothing;) Failing unit tests: the declined notice text, the `file:` addition, the CDN notice with "Allow cdn.example" that asks and repeats the open; other tabs and selection keep working after a declined request.
- [x] 4.2 (not built by user decision (2026-12-14, "keep host permissions as built"): spike (c) found that Chrome counts the content scripts' `<all_urls>` match as site access for the extension pages, so a request would gate nothing;) D4 and D5 in the locator result and the shared open notice; 4.1 passes.

## 5. E2E

- [x] 5.1 Launch option for `--host-resolver-rules` in `e2e/helpers/devtools-cdp.ts`.
- [x] 5.2 (no grant method works headless and none is needed: the spec checks the sources are found with no grant) New spec (`e2e/tests/site-access-devtools.spec.ts`): the "Sources found after a grant" and "Declined in DevTools" scenarios with the grant method from 1.1; Aurelia 1 fixture first (Open in editor on a v1 component), then Aurelia 2. If 1.1 found no headless grant: the declined path only, and the grant check goes to the manual checklist in `design.md`.
- [x] 5.3 Run the existing source navigation e2e once (`open-in-editor*`, `open-template-devtools`, `inspector-links*`; re-grep) to confirm localhost behaviour is unchanged.

## 6. Close

- [x] 6.1 Guide (Install and Open in editor / Open in Sources: the prompt per site, the notices, where to remove a site) and the Antora Install and source navigation pages; `docs/store/listing.md` text if the description mentions host access.
- [x] 6.2 `openspec validate optional-host-permissions --strict`.
- [x] 6.3 (self-review) Senior Engineer code-quality review; fix should-fix findings.
- [x] 6.4 `bun run build`; `dist/manifest.json` has the D1 lists and no `web_accessible_resources`; pre-hook at most 3840 bytes.
