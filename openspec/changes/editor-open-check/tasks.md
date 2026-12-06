# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Outcome

- [x] 1.1 `editor-link` unit: `openEditorUrl` returns `opened` for 200, `refused` for 404/403, `no-answer` for a rejected fetch and a 3 s timeout (fake timers); fetch options from D1; non-http schemes through `openExternal`. tests/editor-open.spec.ts. The 3 s limit is a `setTimeout` race plus `AbortController` instead of `AbortSignal.timeout`, so fake timers drive it.
- [x] 1.2 Unit: `/api/about` product name, cached per port; port scan 63342-63352 only after a failure. Deviation: the product name is not cached. `/api/about` runs alongside the file request, so it costs no time, and a cache would keep the old name after switching IDEs on a port.

## 2. Messages

- [x] 2.1 `sidebar-debug-host` unit: the copy in design "Copy" exactly for opened, refused, no answer (with and without other IDEs), other http and non-http; path copied on failures. tests/sidebar-debug-host-editor.spec.ts. Failures now return `ok: false`.
- [x] 2.2 `settings-page` unit: JetBrains hint shown only for the JetBrains preset. The existing hint constant got the new text; the VS Code case was already covered.
- [x] 2.3 The DevTools link handler (round 8) uses the same outcome and messages. The link handler opens the editor only for `kind: opened` and falls back to Sources otherwise. It has no message surface, so it shows no copy.

## 3. E2E, docs, build

- [x] 3.1 E2E: a Bun stub server on a free test port (not 4180/4181, not 6334x) answering `/api/about` and 404 on `/api/file`; custom template pointing at it; Open in editor shows the refusal message. Added to e2e/tests/open-in-editor-devtools.spec.ts with the existing Node stub server on a free port. It also checks that the file request carries no Origin, Referer or cookie (Chrome for Testing 151 sends `sec-fetch-site: none` from the extension page).
- [x] 3.2 Sync `openspec/specs/component-source-navigation`; user guide "Open in editor" (JetBrains setting, ports); Antora pages. Also MODIFIED "Opening and feedback" (component-source-navigation) and "Editor hints per preset" (devtools-settings), and the troubleshooting pages.
- [x] 3.3 `bun run build`; ask the user to try WebStorm with the setting off (message) and on (file opens). Built. The WebStorm check with the setting off and on is left to the user.
