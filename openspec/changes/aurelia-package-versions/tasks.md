# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`. They write or update e2e specs but never run Playwright. TDD: the failing unit test first. The UX expert reviews every visible change. Hook cap: +100 bytes in `build/hook.js`.

## 1. Verify

- [ ] 1.1 Design "Verify first" 1-3; results (sm-script shapes, read time) in design.md.

## 2. Build

- [ ] 2.1 `src/shared/package-versions.ts` parser with real URL samples, negatives and the two-versions rule (unit first).
- [ ] 2.2 Debug host `getPackageVersions()` from `script` and `sm-script` URLs, cached per document (unit with a `getResources` stub).
- [ ] 2.3 Settings footer and Overview header show the exact Aurelia version when proven, with the source in the title; unchanged otherwise (unit).
- [ ] 2.4 Plugins tab detail header: proven package version for Dialogs, i18n and Validation; a plugin's own `version` (hook `plugins.ts` passes it, at most 32 characters) as "<version>, reported by the plugin" (unit; hook bytes measured).
- [ ] 2.5 E2E: both fixtures show no exact version as built; with a routed versioned script URL the footer and the Overview show it (Aurelia 1 and 2).
- [ ] 2.6 Docs: user guide (Settings, Overview, Plugins, Plugin API `version`), `settings.adoc`, the Overview and Plugins Antora pages, the plugin API page; backlog row for agent tools (D7).

## 3. QA

- [ ] 3.1 QA: unit, lint, build; touched e2e specs headless, `HEADED=1` and `SLOW=4`; Aurelia 1 specs; bytes; ponytail review.
