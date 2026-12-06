# Design

## Context

`SidebarDebugHost.attach` adds `chrome.devtools.network.onNavigated` → `onNavigated()` → clears the locator, workspace roots and selected frame, calls `consumer.onInspectedPageNavigated()`, and ends a pick. `DevtoolsShell.onInspectedPageNavigated` fans out to `pageListeners` (Timeline, Messaging, Store, Components, Plugins). `devtools.ts` has its own `onNavigated` that reinstalls the hook. Chrome 158 fires `onNavigated` for `pushState` (§18.1); Chrome for Testing 151 does not.

## Decisions

**D1 Page change check.** On `onNavigated` the host evaluates `performance.timeOrigin` in the inspected window (top frame). If it equals the stored value: call `consumer.onInspectedUrlChanged?.()` and stop. Otherwise (or when the eval fails, or no value is stored): store the new value and run today's `onNavigated()` body. The value is first read on `attach`. `devtools.ts` keeps its own last `timeOrigin` the same way and skips `installHooksIfAllowed()`, `locator.clear()` and the `workspaceRoots` reset for an unchanged one; `detectAfterLoad()` still runs (cheap, idempotent).

**D2 Timeline sequence guard.** `TimelineSnapshot.timeOrigin = performance.timeOrigin`. `TimelineTab` stores the last seen value; when a snapshot brings another one it sets `lastSeq = 0` and reads again from 0 (one extra call), else it never lowers `lastSeq`. `onPageNavigated` still sets `lastSeq = 0` (a real page change). Streamed rows of a new document arriving before the catch-up are dropped by the seq filter and come back with the catch-up, as today.

**D3 Navigation row titles** (hook, `recordPublish`):

| Router event | Title |
|---|---|
| `navigation-start` | `Navigating to <path>` |
| `navigation-end` | `Navigated to <path>` |
| `navigation-end` with redirect | `Navigated to <to> (redirected from <from>)` |
| `navigation-cancel` | `Navigation to <path> cancelled` |
| `navigation-error` | `Navigation to <path> failed: <error>` |
| page load (no start event) | unchanged: `page load <path>` / `page load <from> → <to>` |

`<path>` is `rootedPath(instructionsText(msg.instructions))` (`/users/1`, `/` for the empty path). `detail.instructions` stays for search and the Router link.

**D4 Routed component.** On `navigation-end` the hook takes the deepest node of `router.routeTree.root` along the first child path that has a component instance, and sets `componentId` (instance id) and `componentName`. All routed components top-down go into `detail.components` (`"app > user-detail"`, names only). Aurelia 1: `router.currentInstruction` deepest `viewPortInstructions[*].controller.viewModel`.

**D5 Event section.** For a navigation row the Event section shows, in order: "Path" (`/users/1`), "Trigger" (the router trigger `popstate` or `hashchange` → "back or forward", `api` → "link or code"; the router cannot tell a `load` link from a `router.load()` call), "Components" (`app > user-detail`), "Redirected from" when set, "Error" when set. The Component column link and hover highlight work as for other rows.

## Copy

- Rows: see D3.
- Event section labels: "Path", "Trigger", "Components", "Redirected from", "Error".
- Trigger words: "link or code", "back or forward".

## Types

`TimelineSnapshot.timeOrigin: number`; `DebugHostConsumer.onInspectedUrlChanged?(): void`.

## Risks

`timeOrigin` read during a loading document can fail: counted as a page change (old behaviour).
