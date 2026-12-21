## Context

Read on HEAD `2f81fe22` (round 79 QA passed, no open product defect). Bytes (built): `build/hook.js` 254,731 of 260,000, `hook-plugins.js` 16,707 of 20,000, pre-hook 3,714.

- `src/sidebar/source-locator.ts` `sourcesMatching(text)`: `stem = /([^/]+)\.[cm]?[jt]sx?$/.exec(path)?.[1]`, then `names.add(stem.replace(/-/g, ''))`. A source `src/components/user-card/index.ts` gives `index`.
- `src/hook/updates.ts` `spent` sums `ms` per component id from the Profiler's measure of each `updateTarget`; nested writes run inside the outer measure.

## Verify first

1. Unit in `tests/source-locator.spec.ts`: map sources `src/components/user-card/index.ts` and `src/app.ts`, `sourcesMatching('components/')` must contain `usercard` (the hyphen-free form the other cases use) and not `index`. It fails at HEAD.
2. Read `spent` and `wrapUpdateTarget` once more and confirm the double count only happens when a write starts another component's writes; if a nested write is already excluded, drop D2 and say so in the commit body.

## Decisions

**D1 Folder for index.** When the stem is `index`, use the folder name before it (`/([^/]+)\/index\.[cm]?[jt]sx?$/`), else the file name. An `index.ts` at the path root with no folder is skipped. No other layout (barrel files re-exporting several components) is guessed.

**D2 Say it, do not subtract.** The requirement and the docs say the time includes the work a write starts, such as a child's own writes. Subtracting nested time is what the Profiler's own update time does; doing it for outlines costs hook bytes on every write while profiling.

## Not done

- Barrel `index.ts` files that export several components: the folder name is the only guess made.
