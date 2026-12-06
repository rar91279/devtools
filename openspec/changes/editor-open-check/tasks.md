# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Outcome

- [ ] 1.1 `editor-link` unit: `openEditorUrl` returns `opened` for 200, `refused` for 404/403, `no-answer` for a rejected fetch and a 3 s timeout (fake timers); fetch options from D1; non-http schemes through `openExternal`.
- [ ] 1.2 Unit: `/api/about` product name, cached per port; port scan 63342-63352 only after a failure.

## 2. Messages

- [ ] 2.1 `sidebar-debug-host` unit: the copy in design "Copy" exactly for opened, refused, no answer (with and without other IDEs), other http and non-http; path copied on failures.
- [ ] 2.2 `settings-page` unit: JetBrains hint shown only for the JetBrains preset.
- [ ] 2.3 The DevTools link handler (round 8) uses the same outcome and messages.

## 3. E2E, docs, build

- [ ] 3.1 E2E: a Bun stub server on a free test port (not 4180/4181, not 6334x) answering `/api/about` and 404 on `/api/file`; custom template pointing at it; Open in editor shows the refusal message.
- [ ] 3.2 Sync `openspec/specs/component-source-navigation`; user guide "Open in editor" (JetBrains setting, ports); Antora pages.
- [ ] 3.3 `bun run build`; ask the user to try WebStorm with the setting off (message) and on (file opens).
