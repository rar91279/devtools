# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never `HEADED`; never touch ports 4180/4181).

## 1. Layout

- [x] 1.1 `profiler-waterfall` unit: legend toolbar and zoom group before the tree in DOM order; Ranked view has no bar.
- [x] 1.2 `profiler-tab` unit: "Selected row" region after the waterfall with actions in order; empty text; status line has no detail text. The region also serves the Ranked view (the selected component's activation), under the list.
- [x] 1.3 CSS: waterfall scroll area takes the remaining height; narrow layout wraps the bar. Changed in use: the waterfall takes only the height of its rows (scrolling when taller), so with few rows the region sits right under the last row instead of at the bottom edge; it stays in view either way.

## 2. Wheel zoom

- [x] 2.1 Unit: Ctrl+wheel and Meta+wheel zoom with the formula, anchor within 1 px, clamp 1-64, `deltaMode` 1; plain wheel neither zooms nor prevents default; one redraw per frame.
- [x] 2.2 Unit: button titles (Ctrl and Cmd variants).

## 3. E2E, docs, build

- [x] 3.1 E2E: Record, click `+`, Stop at 800 × 600: "Selected row" in the viewport with "Select in Components"; Ctrl+wheel via `page.mouse.wheel` with Control held changes the ruler.
- [x] 3.2 Sync `openspec/specs/profiler-tab-ui`; user guide Profiler; Antora `profiler.adoc` (screenshots regenerate in `spacing-scale`). Screenshots `profiler.png`, `profiler-dark.png` and `profiler-narrow.png` were regenerated here too, since the layout changed.
- [x] 3.3 `bun run build`.
