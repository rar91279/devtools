# Tasks

TDD: the failing unit test first for each behaviour fix; each deletion records a grep proof here before the code goes. Developers run only the touched spec files and `bun run lint` (zero warnings); QA runs the full suite. E2E headless, never `HEADED`, never ports 4180/4181. Never assert DOM elements with `toBe`/`toEqual`. No permission added; pre-hook at most 3840 bytes; `package.json` unchanged. Never a git worktree. Commit each finished group.

## 1. Detection from the inspected tab (audits 3, 16)

- [x] 1.1 Failing unit tests: a message from another tab id runs no eval; a version `'2;alert(1)'` evals `null`.
- [x] 1.2 D1 and D2 in `src/devtools/devtools.ts`; 1.1 passes.

## 2. Legacy relay (audit 4)

- [x] 2.1 Grep proof: `emitDevtoolsEvent`, `createPropertyWatchers`, `tryEventDrivenWatching`, `useEventDrivenWatching`, `property-change`, `tree-change`, `aurelia-devtools:` over `src`, `tests`, `e2e`; paste the hits here and name the user of `serializePropertyValue`.
  - Hits before the delete (src): `contentscript.ts:76-97` (the two forwarders), `install.ts:54,388,576,1073-1074,1094` (import, `createPropertyWatchers`, `emitDevtoolsEvent` on the hook, `attach/detachPropertyWatchers` on the hook, the dispatcher), `property-watchers.ts` (whole file), `types.ts:115` (`emitDevtoolsEvent?`), `devtools-shell.ts:191` (the `au-devtools:property-change` listener), `sidebar-debug-host.ts:285,913-951,971-987` (`useEventDrivenWatching`, `tryEventDrivenWatching`, the detach eval).
  - Hits in tests: `contentscript.spec.ts:147-195` (three forwarder tests), `contentscript-events.spec.ts:52-56`, `sidebar-app.spec.ts:175-190` (relay handler), `sidebar-debug-host.spec.ts:477-535` (event-driven tests) and two eval stubs (1971, 2014). None in `e2e`.
  - Not the relay (kept): the stream kinds `tree-changed` and `property-changed` (`tree.ts`, `watch.ts`, `devtools-shell.ts:631-632`), `reactivity.ts` `property-changed` kind, and the `aurelia-devtools-hook`/`aurelia-devtools-content` message sources.
  - `serializePropertyValue` user: `install.ts` `getPropertySnapshot` (and `tests/hook-bounded-values.spec.ts`); moved to `src/hook/sanitize.ts` next to `sanitizeForTransport`, which it wraps.
- [x] 2.2 Delete the content-script forwarders, the shell listener, the sidebar event-driven watching and detach eval, `createPropertyWatchers` and `emitDevtoolsEvent` and their wiring; move `serializePropertyValue`; delete the tests that cover only deleted code. Re-grep: no hits outside the moved helper.
  - Re-grep over `src tests e2e`: only the tests that assert the relay is gone. `openspec/specs/component-live-state` "Watch before the fallback poll" no longer names the legacy watchers (delta added to this change). `docs/team/ux/reactivity-graph.md` no longer names the relay message.
- [x] 2.3 Targeted: the property-watch unit specs and the property-watch e2e specs on both fixtures (Aurelia 1 first).
  - Unit: `sidebar-debug-host`, `sidebar-app`, `contentscript`, `contentscript-events`, `hook-bounded-values`, `inspector-reactivity` 380/380; `hook-property-watch`, `hook-watch`, `hook-bounded-values` 58/58. E2E: `aurelia1-devtools`, `property-watch`, `property-watch-devtools` 63/63.

## 3. web_accessible_resources (audit 7)

- [x] 3.1 Failing unit test: `manifest.json` has no `web_accessible_resources`.
- [x] 3.2 Grep proof for `web_accessible_resources` in the repo (manifest, specs, docs, build config); remove the block, update `docs/team/architecture.md` and any release-packaging check.
  - Hits outside `tmp/` (third-party clones) and `archive/`: `manifest.json:15-26` (the block), `openspec/specs/devtools-panel/spec.md:10`, `docs/team/architecture.md:32`; the rest are this round's plan (roadmap, backlog, this change). No build config or release script names it; `vite.config.mjs` copies `manifest.json` as is. No page-side code loads a `chrome-extension://` URL (`getURL` is used only by the devtools page and the extension UIs). The release check is the new `tests/release-files.spec.ts` case.
- [x] 3.3 E2E in real DevTools on both fixtures: the Aurelia panel, Elements sidebar and Sources pane render.
  - `aurelia1-devtools`, `detection-states-devtools`, `sources-pane-devtools`, `open-in-aurelia-panel-devtools`, `sidebar-search-devtools`: 52/52 against the build without the block.

## 4. Docs link (audit 10)

- [x] 4.1 List the docs URLs in Aurelia 1 and 2 error messages in `design.md` Results.
- [x] 4.2 Failing unit tests: Aurelia docs URL kept; other URL dropped.
- [x] 4.3 Narrow `DOCS_URL` (D5); 4.2 passes.

## 5. Close

- [x] 5.1 `openspec validate audit-trust-boundaries --strict` and `openspec validate --all --strict`.
- [x] 5.2 Senior Engineer code-quality review; fix should-fix findings. Changes, 1 should-fix fixed: the Timeline Docs link is checked on the extension side (`fa5b0668`).
- [x] 5.3 `bun run build`; `dist/manifest.json` has no `web_accessible_resources`. QA 37 built last; `grep -c web_accessible_resources dist/manifest.json` gives 0.
