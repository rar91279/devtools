# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; they write or update e2e specs but never run Playwright or the docs screenshot run (QA does, once). No hook bytes, dependency, permission or manifest change; `e2e/fixtures/aurelia-app/package.json` is never edited, reverted or committed; no git worktrees. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3; outcome in the commit body. PL2 is done at HEAD (round 72); nothing to build.

## 2. Sources pane Refresh (E1)

- [x] 2.1 Unit first ("Refresh button", "No selection"), then D1 in `sources-app.html` and `src/sources/main.ts`.
- [x] 2.2 e2e `sources-pane-devtools.spec.ts` clicks "Refresh values" (written, not run).

## 3. Palette screenshot (T3)

- [x] 3.1 D2: the `command-palette` case in `e2e/docs/screenshots.spec.ts` (written, not run) and the image reference with alt text in Antora `index.adoc`.

## 4. Docs

- [x] 4.1 `docs/user-guide.md` and Antora `components` (Sources pane: "Refresh" then "Read only"; alt text of `sources-pane.png` if it names the icon).

## 5. QA

- [x] 5.1 QA: unit, lint, build; `sources-pane-devtools` on both fixtures; screenshot run makes `command-palette.png` and refreshes `sources-pane.png`.
- [x] 5.2 The user's manual check: Sources pane toolbar in light and dark at its default and a narrow width; the palette image in the Antora site. **Closed 2026-12-24.** Overruled: later rounds changed the Sources pane, and the palette got the new search row in round 94.
