## Context

Code read on HEAD `d22b03f7`.

- `src/panel/panel-app.html:8` shows `versionLabel` ("Aurelia 2") as a plain span; `panel-app.css:231` hides it below 720 px (`@container (max-width: 719.98px)`), and the panel root is the inline-size container.
- `PanelApp.refreshOptionalTabs` already calls `debugHost.getApps()` (`AppSummary[]`: `version`, `host`, `rootId`, `router`, `stores`, `plugins`) for the selected frame.
- `overview-tab.ts` `appCards(apps, roots, router, errors)` builds each app's name (root name, else `<host>`) and its counts line from the component tree.
- Grouping per app today: Components tree top-level nodes are the app roots (`AppSummary.rootId` = root `componentId`); Services containers hang under `root:<index>` (`services-tab.ts` `appOf`); Messaging names and log entries carry `appIndex` and the tree groups them as `app:<appIndex>`.
- Router reads the first app with a router (`src/hook/router.ts` `findRouter`); Store lists every store by name; Timeline, Profiler and Memory record the whole document.
- The Overview review probe (420 px) showed only Components and "»" left in the tab bar when the switcher text sat in the toolbar.

## Verify first

1. On both fixtures with `?twoApps`: `getApps()` order equals the Services `root:<index>` order and the Messaging `appIndex`, and each `rootId` equals a top-level Components node id (with `frameKey` for an iframe app). Record in Results. If an index differs, the scope is carried as the root id and each tab maps it, and the design is updated before building.
2. Measure the tab bar at 420, 554 and 760 px on the v2 fixture with and without `?twoApps` (tabs in the bar, tabs in "»"). Record in Results; the D3 limit is checked against it.

## Decisions

**D1 Shown only with two or more apps.** The switcher replaces nothing on a one-app page: `versionLabel` stays as it is. With two or more apps in the selected frame (`apps.length >= 2` from the `getApps()` answer `refreshOptionalTabs` already reads), a button precedes the version label. Label: "All apps ▾" while unscoped, "<name> ▾" plus a muted "1 of 2" once an app is picked; the button's `aria-label` is "App: All apps" or "App: <name>, 1 of 2", `aria-haspopup="menu"`, `aria-expanded`.

**D2 Menu.** The existing `more-menu` pattern (`role="menu"`, `menuitemradio`, arrow keys, Escape returns focus to the button). Items: "All apps", then each app: the name as the item label and one muted fact line from `appCards` (`counts`, plus "router" and the store names when present). The tree for `appCards` is read with `getComponentTreeV2()` when the menu opens, not before. The last line, not an item: "Scopes Components, Services and Messaging." The checked item is the current scope.

**D3 Narrow dock.** At 720 px and wider the switcher is a text button in `.panel-bar` before the version label. Below 720 px (the same container query that hides the version) it becomes a `tool-btn` in `.panel-actions` with an icon (two stacked boxes, 14 px like the picker) and the same `aria-label` and title; the text form is hidden. So on a two-app page the tab bar loses one tool button (24 px plus the actions gap) below 720 px and nothing on one-app pages; the round 67 554 px split on the one-app fixture is unchanged.

**D4 Scope per tab.** `PanelApp.appScope: number | null` (index into the selected frame's `getApps()` answer; null = All apps) and `scopeRootId: string | null`. Picking announces "Components, Services and Messaging now show <name>." or "Components, Services and Messaging show every app."
- Components: top-level tree items are filtered to the node whose id is `scopeRootId`; search, the palette rows and the toolbar counts follow the filtered tree. Selecting a component of another app from elsewhere (a link, the picker, Elements selection) sets the scope back to All apps first and announces it, so a selection is never hidden.
- Services: the Containers tree shows only containers whose `appOf` is `root:<appScope>`; a selected container of another app is cleared.
- Messaging: the Subscribers tree shows only `app:<appScope>`; the Messages log shows only entries with that `appIndex`. Counts and the status bar follow.
- All other tabs ignore the scope. The template reads `shell.appScope` directly in each filter getter so Aurelia tracks it.

**D5 Reset.** `appScope` goes back to null on `onInspectedPageNavigated`, in `followFrame`, and when a `getApps()` answer no longer has the picked index or its `rootId` changed. Not saved.

No `types.ts` change. Contracts (architecture.md section 4): pull only, through the existing `getApps` and `getComponentTreeV2`.

## Results

(filled in by the Developer)
