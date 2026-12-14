# Tasks

TDD: the failing unit test first in each group. Re-grep every line reference before editing. Developers run only the touched spec files and `bun run lint` (zero warnings); QA runs the full suite and the `HOOK_MEASURE=1` A/B against `f2d320f2`. `hook.js` stays under its bar; pre-hook, `manifest.json` and `package.json` unchanged. Never a git worktree. Commit each finished group.

## 1. Copy budget (audit 2)

- [x] 1.1 Failing unit test: the shared depth-5 graph (30 keys, 50 items) copies in under 50 ms with `[Too large]`; a small payload is unchanged; a real cycle still gives `[Circular]`.
- [x] 1.2 D1; 1.1 passes.

## 2. Transportable copies (audit 3)

- [x] 2.1 Failing unit tests: `structuredClone(sanitizeForTransport({ a: Symbol('id'), b: [10n], m: new Map([[1, 2]]), s: new Set(['x']) }))`; `serializePropertyValue(Symbol('x'))` and `(10n)`; a flush whose post throws keeps draining; a store with `{ total: 10n }` attaches and records; an attach that throws once is retried.
- [x] 2.2 D2 in `sanitize.ts`.
- [x] 2.3 D3 in `stream.ts`; D4 in `store.ts` (and the `plugins.ts` copy); 2.1 passes.

## 3. Binding detection (audit 8)

- [x] 3.1 Failing unit tests: `{ from: 'a', to: 'b' }` and `class KeyBindingService {}` are not bindings; Aurelia 1 and 2 binding doubles and a v2 instruction still are.
- [x] 3.2 D5; 3.1 passes.

## 4. Aurelia 2 template hints (audit 15)

- [x] 4.1 Failing unit tests: the v2 `${firstName}` row gets its expression hint; a view-model `view` getter is not called.
- [x] 4.2 D6; 4.1 passes.

## 5. Close

- [x] 5.1 Targeted e2e on both fixtures (Aurelia 1 first): Timeline Event bus payloads, Messaging log, Store tab, the inspector Template section.
- [x] 5.2 `hook.js` size against round 38 (234,536 bytes); note it in Results.
- [x] 5.3 `openspec validate audit2-hook-values --strict` and `openspec validate --all --strict`.
- [x] 5.4 Senior Engineer code-quality review; fix should-fix findings.
- [x] 5.5 `bun run build`.
