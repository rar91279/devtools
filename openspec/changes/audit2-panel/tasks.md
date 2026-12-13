# Tasks

TDD: the failing unit test first in each group. Re-grep every line reference before editing. Developers run only the touched spec files and `bun run lint` (zero warnings); QA runs the full suite. Never assert DOM elements with `toBe`/`toEqual`. No hook code; pre-hook, `manifest.json` and `package.json` unchanged. Never a git worktree. Commit each finished group.

## 1. Alt shortcuts while typing (audit 6)

- [ ] 1.1 Failing unit tests: Alt+U in an input does not toggle and is not prevented; Alt+E/O/S in a value editor do nothing and are not prevented; outside a field they still work.
- [ ] 1.2 D1; 1.1 passes.

## 2. Memory snapshots (audit 9)

- [ ] 2.1 Failing unit tests: two snapshots while measuring both get the answer; Clear disabled while taking.
- [ ] 2.2 D2; 2.1 passes. Targeted e2e: the Memory tab spec on both fixtures (Aurelia 1 first).

## 3. Fast tree selection (audit 12)

- [ ] 3.1 Failing unit test: the first reply resolved last does not call `onElementPicked`.
- [ ] 3.2 D3; 3.1 passes.

## 4. Plugin action error (audit 18)

- [ ] 4.1 Failing unit tests: switching result id clears the error; refreshing the same result keeps it.
- [ ] 4.2 D4; 4.1 passes.

## 5. Close

- [ ] 5.1 `openspec validate audit2-panel --strict` and `openspec validate --all --strict`.
- [ ] 5.2 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 5.3 `bun run build`.
