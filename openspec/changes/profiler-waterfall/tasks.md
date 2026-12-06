# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Math on v3

- [x] 1.1 `profile` unit: tree rows from spans (parent, level, start order), own time, Aurelia time, ranked sums, longest activity; the adapter and v2 helpers removed.

## 2. Activities and waterfall

- [x] 2.1 `profiler-tab` unit: Activities listbox names, "Other requests (3)", longest selected after Stop, "Waterfall"/"Ranked" only with a profile, status text.
- [x] 2.2 `profiler-waterfall` unit: row names and accessible names per kind; Down then Right on a collapsed activation expands it; Left goes to the parent; Enter selects.
- [x] 2.3 Unit: legend "Requests" off hides request rows and sets `aria-pressed="false"`; "Waiting" is not a button.
- [x] 2.4 Unit: Zoom in, Zoom out, Fit and `+`/`-`/`0`; Fit restores the range; the selected row stays in view; 1,500 spans draw 1,000 rows and "Show 500 more".

## 3. Detail, Ranked, theme

- [x] 3.1 Unit: each detail line from D8 exactly, request lines with "probably", "not started by a component hook", hidden timing and headers-only; Copy URL copies the full URL and announces "URL copied".
- [x] 3.2 Unit: Ranked header and option names; Select in Components, Open in Sources (hook function for hook rows), Open in editor.
- [x] 3.3 `tokens.css` `--wf-*` for light and dark; CSS for hatch, legend, narrow layout (container query below 480 px).

## 4. E2E, docs, build

- [x] 4.1 E2E: Record, click `+`, Stop: "click → increment()" is listed and the waterfall has a `counter` updates row; navigate to `/users/1` while recording: the waterfall nests `GET /users/1.json` under `loading()`; Open in Sources on `loading()` in real DevTools opens `user-detail.ts`.
- [x] 4.2 Sync `openspec/specs/profiler-tab-ui` and `ui-theme`; rewrite user guide Profiler and Antora `profiler.adoc`; regenerate the Profiler screenshots (light, dark, 360/554/1200 px) with `e2e/docs/playwright.config.ts`.
- [x] 4.3 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
