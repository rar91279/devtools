# Tasks

TDD. Developers run only the unit tests they touch, `bun run lint` and `bun run build`. Never run Playwright. Hook at most +150 bytes; give the bytes in the commit body. Commit each finished task.

## 1. Verify

- [ ] 1.1 Design "Verify first" 1-3. Put the outcome in the first commit body.

## 2. Build

- [ ] 2.1 R1 owner fallback in `timeline.ts` `ownerOf` (unit: a routed child's binding resolves to its custom element; a second lookup hits the map).
- [ ] 2.2 R2 detection refresh on `app-started` (unit in the shell: the event turns `checking` to `detected` without waiting for the poll).
- [ ] 2.3 R3 Aurelia 1 converter owner index built on the first miss after a tree change (unit).

## 3. QA

- [ ] 3.1 QA: unit, lint, build; resources-devtools and sources-pane-devtools on both fixtures; `RELIABILITY_MEASURE=1` on both fixtures (Aurelia 2 at most 1,000 ms); HOOK_MEASURE A/B; bytes. Then tick converter-callers 3.1 and archive it with this change.
