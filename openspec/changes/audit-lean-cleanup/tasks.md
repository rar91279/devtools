# Tasks

Every deletion records its grep proof (command and hits) in this file before the code goes. The `evalHook` move pins today's results with unit tests first. Developers run only the touched spec files and `bun run lint` (zero warnings); QA runs the full suite. No new dependency; no lockfile with `private-registry.example`; pre-hook at most 3840 bytes; `manifest.json` unchanged by this change. Never a git worktree. Build after `audit-trust-boundaries`. Commit each finished group.

## 1. Unused types and finders (audit 12)

- [x] 1.1 Grep proof for `AureliaHooks`, `IMessages`, `DefaultPayload`, `AureliaComponentSnapshot`, `ComponentTreeChangeRecord`, `PluginsChangedPayload`, `ErrorLog`, `UpdateHighlighter` and each exported finder in `src/contentscript/contentscript.ts` over `src`, `tests`, `e2e`, `docs`.
  Proof: `grep -rnw <name> src tests e2e docs` per name. The eight types had one hit each, their declaration, plus `docs/team/architecture.md:216` for `AureliaHooks`. `getAureliaInstance`, `getAureliaV1Instance`, `getAureliaV2Instance`, `detectAureliaVersion`: hits only in `contentscript.ts` itself (including the `window.*` assignments in the isolated world, which no script reads) and `tests/contentscript.spec.ts`.
- [x] 1.2 Delete them and the tests that cover only the finders; `docs/team/architecture.md` if it names `AureliaHooks`.
- [x] 1.3 Re-scan `src/shared/types.ts` exports for names that became unused; delete with proof. `bun run lint` clean.
  Proof: a bun script counted every `export` name of `types.ts` over `src`, `tests`, `e2e` (399 files). No name has only its declaration; nine (`DependencyInfo`, `DependencyOwner`, `ContainerHierarchy`, `RouteParamInfo`, `RepeatItem`, `TemplateInstructionInfo`, `StoreInfo`, `RequestTiming`, `LeakedComponent`) are used only inside `types.ts` by other used types, so they stay. Nothing more deleted.

## 2. Shared workspace-root and open-resource (audit 13)

- [x] 2.1 Grep proof for `pageScripts`, `detectWorkspaceRoot`, `openResource` and the workspace-root cache in both files.
  Proof: `grep -n "pageScripts\|detectWorkspaceRoot\|openResource\|workspaceRoots" src/devtools/devtools.ts src/sidebar/sidebar-debug-host.ts`: two copies of `pageScripts` and `openResource` (devtools.ts without the missing-API guards), two copies of the root cache (devtools.ts module `Map`, sidebar host field), no other file. The guards are covered by `sidebar-debug-host.spec.ts`; the shared module still gets its own spec, `tests/open-resource.spec.ts` (failed first: no module).
- [x] 2.2 If the guard is untested, a failing unit test for the shared module first; then move the sidebar's version to `src/shared/open-resource.ts` (D2); both callers import it; their specs pass.

## 3. evalHook (audit 14)

- [x] 3.1 Unit tests pinning `evaluateExpression` (hook missing, throw, success) and `getExpandedValue` (missing, value) results.
- [x] 3.2 Rewrite both through `evalHook` (D3); 3.1 passes.
  The pinning tests (`evaluate and expand run the page code` in `tests/sidebar-debug-host.spec.ts`) run the eval code against a fake hook; they passed on the old code and pass unchanged on the new. One text differs only when a replaced page hook throws past `evaluateInComponentContext` (whose own try catches every evaluation error): the error now reads `Error: boom` instead of `boom`, so the test checks that it contains the message.

## 4. Dead CSS, tslib, src/images (audit 15)

- [ ] 4.1 Grep proof for each CSS class in `src` and `tests`; delete the unused rules.
- [ ] 4.2 Failing unit test "Package check"; `bun remove tslib`, drop `importHelpers`; test passes; `bun.lock` has no `private-registry.example`.
- [ ] 4.3 Proof `src/images/` equals `images/` (byte compare) and nothing references `src/images`; delete it.
- [ ] 4.4 `bun run build`; compare `dist/build` sizes with before in Results.

## 5. Close

- [ ] 5.1 `openspec validate audit-lean-cleanup --strict` and `openspec validate --all --strict`.
- [ ] 5.2 Senior Engineer code-quality review; fix should-fix findings.
- [ ] 5.3 `bun run build`.
