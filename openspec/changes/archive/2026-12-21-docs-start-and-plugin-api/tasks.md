# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). No product code, 0 hook bytes. No dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; the user's `docs/antora/README.md`, `supplemental-ui/partials/toolbar.hbs` and `_AureliaDevTools.pdf` are left alone; no git worktrees. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-4; outcome in the first commit body.
- [x] 1.2 Run `git status -- docs/antora`: at planning time `index.adoc` held the user's uncommitted disclaimer ("This project is not made by the Aurelia team…") and `supplemental-ui/css/aurelia.css` the user's CSS work. Keep that text, never revert or commit the user's hunks; if `index.adoc` still has them when 2.1 starts, write the new text into `panel-basics.adoc` and the user guide, leave `index.adoc` for after the user commits, and say so in the report.

## 2. Build

- [x] 2.1 D1, D2 First minute and Panel basics (Antora and user guide), intro names the Sources pane, nav entry.
- [x] 2.2 Sources pane alt text (3.67).
- [x] 2.3 D3 Plugin API types, replace and ship sentences; badge sentence removed (docs and `plugin-ui` spec).
- [x] 2.4 D4 fixture paragraphs to `e2e/fixtures/README.md`.
- [x] 2.5 D5 narrow dark Elements pane shot case and `image::` line (not run).

## 3. QA

- [x] 3.1 QA: unit, lint, build; docs screenshot run (new `elements-pane-narrow-dark.png`; regenerate `router-history.png`, `messaging-subscribers.png`, `messaging-child-aggregator.png`, 3.86); Antora pages have no broken xref.
