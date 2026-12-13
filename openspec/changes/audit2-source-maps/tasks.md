# Tasks

TDD: the failing unit test first in each group. Re-grep every line reference before editing. Developers run only the touched spec files and `bun run lint` (zero warnings); QA runs the full suite. No pre-hook change; `manifest.json` and `package.json` unchanged. Never a git worktree. Commit each finished group.

## 1. Odd map sources (audit 7)

- [ ] 1.1 Failing unit tests: sources `[null, 'src/50%.ts', 'src/user-card.ts']` give one path for `byName('user-card')`; `templateFor` with a `null` source does not throw; a raw `%` path decodes to itself.
- [ ] 1.2 D1; 1.1 passes.

## 2. Framework frames (audit 13)

- [ ] 2.1 Failing unit tests: `/aurelia-admin/assets/index.js` is app code; real Aurelia 1 package URLs (`aurelia-binding/dist/...`, CDN `aurelia-templating@1.11.1/dist/...`), `@aurelia/` and `node_modules` URLs are framework code.
- [ ] 2.2 D2; 2.1 passes. Targeted e2e: the stack-site specs on both fixtures (Aurelia 1 first).

## 3. Short mapping segments (audit 14)

- [ ] 3.1 Failing unit test: a 2-field segment does not turn later lines into `NaN`.
- [ ] 3.2 D3; 3.1 passes.

## 4. Close

- [ ] 4.1 `openspec validate audit2-source-maps --strict` and `openspec validate --all --strict`.
- [ ] 4.2 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 4.3 `bun run build`.
