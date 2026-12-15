# Tasks

TDD: the failing test first. Developers run only the touched spec files and `bun run lint` (zero warnings); QA runs the full suite once. Never `HEADED`; never open a real IDE (launch stubbed); never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. No new dependency or permission; pre-hook untouched. Runs after `track-updates-split`. Commit each finished task.

## 1. Reproduce

- [ ] 1.1 Failing e2e `e2e/tests/editor-root-per-origin-devtools.spec.ts` ("Two apps in two tabs": v2 and v1 fixture on spare ports, two DevTools, stubbed launch); record today's result (the second tab sends the first tab's root).

## 2. Root per origin

- [ ] 2.1 Failing unit tests: `tests/editor-opener.spec.ts` ("Two origins", "Migration", empty origin stores nothing), `tests/settings-page.spec.ts` ("Label"), shell `syncSetting` ignores another origin's key, link handler uses the inspected origin's root (`tests/link-handler.spec.ts`).
- [ ] 2.2 Design D1-D5; grep every `PREF_EDITOR` and `editor.prefs.root` use (`editor-opener.ts`, `devtools-shell.ts`, `settings-page.ts`, `devtools.ts`); 1.1 and 2.1 pass; "Use this folder", detected-root and JetBrains settings tests stay green.
- [ ] 2.3 Docs: user guide and Antora `settings.adoc` say the root is kept per site (origin) and the editor choice for all sites.

## 3. Check

- [ ] 3.1 Results filled; manual checklist line (branded Chrome: two apps in two tabs, Open in editor opens each in its project; an existing root survives the update for the first app opened); `openspec validate per-origin-editor-root --strict`.
