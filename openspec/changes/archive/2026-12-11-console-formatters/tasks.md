# Tasks

TDD: write the failing test or the baseline measurement first in each group. Run the touched spec files with `bun test <files>` and `bun run lint` (zero warnings) at the end of each group; QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. The pre-hook stays byte-identical (3753 bytes). Aurelia 1 specs three times.

## 1. Baseline

- [x] 1.1 On the starting commit, v2 `?many=1000`: hook install time and page heap after install (`HOOK_MEASURE=1`), tree read time, `inspectAurelia(viewModel)` time (median of 7); recording cost idle, Timeline and Profiler recording, both fixtures; numbers in `design.md` Results.

## 2. View-model map

- [x] 2.1 Failing unit tests: `findByViewModel` resolves a listed view-model through the map without walking the registry; an Aurelia 1 view-model resolves the same; during a leak check's second trip a removed view-model resolves to nothing.
- [x] 2.2 The `WeakMap` in `getInstanceId` and `findByViewModel` (D2).

## 3. Formatter

- [x] 3.1 Failing unit tests (`tests/hook-console-formatter.spec.ts`): `header` on a listed view-model gives the class name and `<user-card>`; `header` on a plain object, a Proxy whose traps throw, `null`, a number and a DOM node returns `null` without calling a trap or getter; `body` lists bindables first, hides internals, reads an Aurelia-observed accessor, shows `(getter)` for a user accessor without calling it, stops at 100 rows with "… N more", ends with `$controller`; a page formatter stays first and a second install adds nothing; a non-array `devtoolsFormatters` is left alone; an Aurelia 1 view-model gets the same header.
- [x] 3.2 `src/hook/console-formatter.ts` (D1, D3-D5) and its wiring in `install.ts`.

## 4. E2E

- [x] 4.1 v2 fixture: select `user-card` in the panel, then in the page `window.devtoolsFormatters` holds the Aurelia entry, its `header($au0)` names `<user-card>` and its `body($au0)` holds the bindable `user` with the fixture's value; a page-defined formatter added before the panel opened is kept.
- [x] 4.2 v1 fixture the same, three times; the Console references specs on both fixtures.

## 5. Docs and close

- [x] 5.1 Guide Console references (Chrome's "Enable custom formatters" switch and what changes); Antora `console.adoc` the same.
- [x] 5.2 Re-measure 1.1 plus `header` on 100 000 non-component objects; numbers here and in `design.md`.
- [x] 5.3 `openspec validate console-formatters --strict`.
- [x] 5.4 Senior Engineer code-quality review; fix should-fix findings. Ticked at archive: the review ran as the round 32 workflow step after the item, and the round 32 QA passed this item.
- [x] 5.5 `bun run build` so `dist/` is current.
