## Why

Round 61 (`warning-owners`) made each Timeline Warning row name its component, but the Components tree still shows nothing: to see which components print Aurelia warnings the user must open the Timeline and group by the Component column. Errors already have a per-component badge ("2 errors"). The Post-RC1 parity gap 8 row asks for the same for warnings; the user picked it for round 68 on 2026-12-19.

Feature id: `component-warning-badges` (backlog Post-RC1 parity gap 8; round 68 item 4). Dependencies: `warning-owners`, `error-recording` (badge model), both archived.

## What Changes

- Hook (about 100 bytes): `getWarningCounts()` answers `{ [componentId]: count }` from the Timeline's recorded warning rows (the sum of each row's `count`), so a panel opened after the warnings were recorded still shows them.
- Panel: a Components tree row whose component has recorded warnings gets a "N warnings" badge ("1 warning") in the warning colour after the error badge, titled "N Aurelia warnings recorded by the Timeline". Counts are pulled when the Components tab attaches and updated from pushed Timeline warning rows; they are dropped on Timeline Clear and on page navigation.
- Unchanged: warnings are still captured only while the Timeline records with the Warnings layer on. Capturing them always would wrap the page's `console.warn` all the time, so every Aurelia warning in the Console would point at the hook instead of the app's line; that is an ASK USER question, not part of this change.

Aurelia 1: the same; v1 warning rows already carry their component (`warning-owners`).

## Capabilities

### Modified Capabilities
- `timeline-recording`: warning counts per component.
- `component-tree-ui`: the warning badge.

## Impact

- `src/hook/timeline.ts` (`warningCounts`), `src/hook/install.ts` (API entry), `src/sidebar/sidebar-debug-host.ts` (`getWarningCounts`).
- `src/panel/tabs/components-tab.ts` (`badgesOf` gains a `warnings` map, the pull and the push), `src/sidebar/styles/*.css` (badge colour from an existing token).
- Docs: `docs/user-guide.md` (Components badges, Timeline warnings), Antora `components.adoc` and `timeline.adoc`.
- Hook bytes: about 100; build bar 249,800 unchanged.
