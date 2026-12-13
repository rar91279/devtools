## Why

A read-only audit (2026-12-13, group D) found code and files that nothing uses or that exist twice:
- Audit 12: unused types in `src/shared/types.ts` (`AureliaHooks`, `IMessages`/`DefaultPayload`, `AureliaComponentSnapshot`, `ComponentTreeChangeRecord`, `PluginsChangedPayload`) and the aliases `ErrorLog` (`src/hook/errors.ts`) and `UpdateHighlighter` (`src/hook/updates.ts`); the content-script finders in `src/contentscript/contentscript.ts` (isolated world, used only by tests).
- Audit 13: `pageScripts`, the workspace-root cache with `detectWorkspaceRoot`, and `openResource` exist twice, in `src/devtools/devtools.ts` and `src/sidebar/sidebar-debug-host.ts`.
- Audit 14: `evaluateExpression` and `getExpandedValue` in `sidebar-debug-host.ts` build their own eval code instead of `this.evalHook(...)`.
- Audit 15: dead CSS (`.tree-header`, `.tree-toggle`, `.tree-title`, `.event-time`, `.event-name`, `.event-component`, `.event-handler`, `.snapshot-row`, `.event-error`, `.service-name`, `.service-origin`); `tslib` in `package.json` with `importHelpers` in `tsconfig.json` (removal approved by the user); `src/images/`, identical to the root `images/`.

Roadmap feature id: `audit-lean-cleanup` (roadmap "Next: round 37", item 4). Dependencies: run after `audit-trust-boundaries` (both touch `contentscript.ts`, `devtools.ts` and `sidebar-debug-host.ts`).

## What Changes

- Delete the unused types, aliases, content-script finders and their tests; re-scan for types that become unused.
- One shared module next to `src/shared/workspace-root.ts` holds `pageScripts`, the workspace-root cache and `openResource` (the sidebar's guarded version); both callers use it.
- `evaluateExpression` and `getExpandedValue` go through `evalHook`, with the same results for the user.
- Delete the dead CSS rules, `tslib` and `importHelpers`, and `src/images/`. The lockfile update adds no `private-registry.example` URL.

No visible behaviour changes; every deletion has a grep proof in its task.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `release-packaging`: the package lists no runtime helper library the build does not use.

## Impact

`src/shared/types.ts`, `src/hook/errors.ts`, `src/hook/updates.ts`, `src/contentscript/contentscript.ts`, `src/devtools/devtools.ts`, `src/sidebar/sidebar-debug-host.ts`, a new `src/shared/` module, `src/sidebar/styles/component-tree.css`, `base.css`, `inspector-internals.css`, `package.json`, `bun.lock`, `tsconfig.json`, `src/images/`, the tests of deleted code, `docs/team/architecture.md` if it names `AureliaHooks`. Bundle sizes may shrink; `hook.js` under 249,800 bytes; pre-hook at most 3840 bytes.
