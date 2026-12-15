# Tasks

TDD: the failing test first. Developers run only the touched spec files (`bun test <files>`, targeted e2e headless) and `bun run lint` (zero warnings); QA runs the full suite once at the end. Never `HEADED`; never use, stop or reuse ports 4173, 4180, 4181, 5173, 4190, 4191. Never assert DOM elements with `toBe`/`toEqual`. No new dependency, permission or manifest change. Runs last in round 50. Commit each finished task.

## 1. Guard first

- [ ] 1.1 Add `tests/open-in-sources-wording.spec.ts` (design D4); it fails on today's tree and lists the hits; record the count in Results.

## 2. Reword

- [ ] 2.1 `src/`: every hit of design D1 (templates, view-model strings, debug-host messages, the shortcut list), keeping D2; update the unit expectations in `tests/` in the same commit; the guard passes for `src/`.
- [ ] 2.2 `docs/`: user guide, Antora pages (`shortcuts.adoc` with the in-app list, `tests/shortcuts.spec.ts` green), store listing (not `docs/store/release-notes-2.0.0-rc.1.md`, kept as written); keep "Reveal in Sources panel"; the guard passes.
- [ ] 2.3 `e2e/tests` and `e2e/helpers` expectations; run the touched e2e files headless (at least the inspector menu, Router, Messaging, Timeline and Resources specs, Aurelia 1 and 2 where they have cases), plus the delta e2e scenario "Panel menu".
- [ ] 2.4 `openspec/specs`: reword in place (design D3, wording only); `openspec validate --all --strict` green.

## 3. Check

- [ ] 3.1 `grep -rnE '\b[Oo]pen(ed|s|ing)?\b[^.\n]{0,60}\bin Sources\b' src docs openspec/specs tests e2e/tests --exclude-dir=team --exclude=release-notes-2.0.0-rc.1.md` is empty; fill design Results; sync the delta spec; `openspec validate open-in-sources-wording --strict`.
