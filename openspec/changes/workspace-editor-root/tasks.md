# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>` (headless; never touch ports 4180/4181).

## 1. Spike and fixtures

- [x] 1.1 v2 fixture: inline `devtools-json` plugin in `vite.config.ts` (`configurePreviewServer` + `configureServer`, fixed uuid). v1 fixture: route in `server.ts`. No new package. From the built panel page in real DevTools, `fetch('http://localhost:4173/.well-known/appspecific/com.chrome.devtools.json')` and record whether the extension origin can read it (expected yes, `host_permissions`). Record in `docs/team/aurelia-capabilities.md`; if blocked, take the hook fallback from design Risks.

## 2. Pure module

- [x] 2.1 `tests/workspace-root.spec.ts`: `isLocalOrigin` (localhost, `app.localhost`, `127.0.0.1`, `[::1]` yes; `example.com`, `192.168.0.5` no) and `parseDevtoolsJson` (valid Windows and POSIX roots; drive root, `/`, relative, `..`, UNC, too long, bad JSON, missing `workspace` rejected). Implement `src/shared/workspace-root.ts`.

## 3. Debug host and opener

- [x] 3.1 `tests/sidebar-debug-host.spec.ts`: `detectWorkspaceRoot` evaluates the origin through `evalIn`, fetches only local origins, caches per origin, clears on navigation. Implement.
- [x] 3.2 `tests/editor-opener.spec.ts`: effective root precedence, `unavailableReason` only when both are empty, the "(project folder from your dev server)" suffix, the D5 messages. Implement in `editor-opener.ts`, `source-locator.ts`, `sidebar-debug-host.ts`; the shell sets `detectedRoot` on attach, navigation and frame switch.

## 4. Settings

- [x] 4.1 Settings unit tests for the three hint states, the Workspace line, "Use this folder" and its announcement. Implement in the Editor group (the popover, or the Settings page if item 4 landed first).

## 5. E2E, docs, build

- [x] 5.1 `e2e/tests/open-in-editor-devtools.spec.ts`: no saved root on the v2 fixture opens `user-card` through the detected root; v1 subscriber the same; Settings show the fixture folder. Existing cases still pass with a saved root.
- [ ] 5.2 Optional check in `workspace-devtools.spec.ts`: over CDP on the DevTools frontend, the automatic file system manager reports the fixture root; skip when the internal module is missing. Not done: optional, and it depends on DevTools internals; the e2e cases in 5.1 already prove the file is served and read.
- [x] 5.3 Sync `openspec/specs` (`component-source-navigation`, `devtools-settings`); user guide "Open in editor" (detected root, Connect in Sources > Workspace); Antora `settings.adoc`, `troubleshooting.adoc`.
- [x] 5.4 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
