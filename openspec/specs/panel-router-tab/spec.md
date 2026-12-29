# panel-router-tab Specification

## Purpose

The Router tab in the Aurelia DevTools panel. It shows the current route, the route tree, route details and navigation history for `@aurelia/router` apps, and it lets the user navigate the page from DevTools.

## Requirements

### Requirement: Current-route header
The Router tab SHALL show the current path as the first control of the Navigate row, a button that selects the current route; its title SHALL read "Select the current route", then "URL <url>" when the url adds a query or fragment, then "Title <title>" without quotes, each on its own line. There SHALL be no separate path header row. While the router is navigating, the "navigating" text indicator SHALL follow the path button.

#### Scenario: Header after navigation
- **WHEN** the page is on `/users/1` and the Router tab is shown
- **THEN** the Navigate row text contains `/users/1`

#### Scenario: One row [unit]
- **WHEN** the current route is `users/2` with the title `User 2` and the url `/users/2?tab=posts`
- **THEN** the Navigate row starts with a button "/users/2" whose title reads "Select the current route", "URL /users/2?tab=posts" and "Title User 2", and no element has the class `router-header`

#### Scenario: Navigating indicator
- **WHEN** the snapshot has `isNavigating: true`
- **THEN** the Navigate row shows the text "navigating", and the dot next to it is `aria-hidden`

### Requirement: Route tree view
The Routes sub tab SHALL render the snapshot tree as an accessible tree (`role=tree`, name "Routes") using the shared tree component. Each row SHALL show the route path and component name. Active routes SHALL have a non-colour active marker, and the deepest active route SHALL have `aria-current="location"`.

#### Scenario: Active route marked
- **WHEN** the page navigates to `/users/1`
- **THEN** the tree has a treeitem with text `users/:id` and `aria-current="location"`, and no other treeitem has `aria-current`

#### Scenario: Inactive routes listed
- **WHEN** the page is on `/users/1`
- **THEN** treeitems for `about` and the home route are present without `aria-current`

#### Scenario: Keyboard navigation
- **WHEN** the tree has focus and the user presses Down, then End, then Home
- **THEN** focus moves along the treeitems, and exactly one treeitem has `tabindex="0"` at each step

### Requirement: Live update on navigation
The tab SHALL re-read the router snapshot when a navigation ends, is cancelled or fails, without a manual refresh. While the panel is hidden, it SHALL NOT poll.

#### Scenario: Page navigation updates the tab
- **WHEN** the Router tab is shown and the page navigates from `/users/1` to `/about` through an in-page link
- **THEN** within 1 s the treeitem `about` has `aria-current="location"` and the header contains `/about`

#### Scenario: Hidden panel does not poll
- **WHEN** the panel is hidden (unit test with a fake host)
- **THEN** no snapshot calls are made until it is shown again

### Requirement: Navigation history
The History sub tab SHALL list one row per navigation id, newest first, updated in place when it ends. Each row SHALL show the time, the path and Details: "Navigating…" while it runs; when it ended the duration, "redirected from <path>" and "by <trigger>" ("link or code", "back or forward"), joined by " · "; "cancelled", with the reason when it is known, or "failed: <message>" otherwise. There SHALL be no Id or Kind column. The sub-tab label SHALL read "History", without a count.

#### Scenario: Start and end rows
- **WHEN** the page navigates to `/users/2`
- **THEN** the History list has one row for `/users/2` whose Details start with a duration in ms and end with "by link or code"

#### Scenario: Error row
- **WHEN** a navigation to `/users/fail` fails
- **THEN** the History list has one row whose Details read "failed: <message>"

#### Scenario: Page load first
- **GIVEN** the user typed `/old-users` into the address bar, with or without DevTools open
- **WHEN** the History list fills
- **THEN** it has a `page load` row with path `/users/1` and Details "Page loaded · redirected from /old-users"; without a redirect Details read "Page loaded" (the row kind word stays `page load`). The hook sends this `page-load` navigation event once, when streaming is on and the pre-hook's `pageLoad` exists, with the page load's time

#### Scenario: In-app redirect on the end row
- **GIVEN** an in-app navigation to `/old-users`, which a redirect route moves to `/users/1`
- **WHEN** the `end` event arrives
- **THEN** the navigation's row shows path `/users/1` and Details "<n> ms · redirected from /old-users · by link or code". On Aurelia 2 the router tap reads it from `navigation-end`, whose `finalInstructions` differ from `instructions`; on Aurelia 1 from `router:navigation:success`, whose instruction differs from the router's `currentInstruction` (aurelia-router reports a redirect's success on the original instruction)

#### Scenario: Empty history
- **WHEN** no navigation events have arrived
- **THEN** the History sub tab shows "No navigations yet. Navigate in the page or use the Navigate field."

#### Scenario: Running navigation [unit]
- **WHEN** a `start` event for id 4 arrives and no end yet
- **THEN** the row for id 4 reads "Navigating…" in Details, and after the `end` event the same row shows the duration

#### Scenario: One failure, one row [unit]
- **WHEN** an error event and then a cancel event arrive for the same id
- **THEN** the list has one row for it, which reads "failed: <message>"

#### Scenario: Focus stays [unit]
- **WHEN** a row has focus and a new navigation starts
- **THEN** the same navigation's row still has focus

### Requirement: Why a navigation was cancelled
On Aurelia 2 a cancelled navigation SHALL say "cancelled: canLoad or canUnload returned false", "redirected to <path> by a guard" (or by its name) or "cancelled: no route matches". It SHALL speak of a redirect only when the router's text holds a route, and say "redirected by a guard" when the target cannot be read. Without a known reason it SHALL say "cancelled", on Aurelia 1 "cancelled by <guard>" when it is known. The router's own text SHALL NOT be shown.

#### Scenario: Guard says no [e2e]
- **WHEN** a `canLoad` returns false
- **THEN** Details read "cancelled: canLoad or canUnload returned false"

#### Scenario: Guard redirects [e2e]
- **WHEN** a `canLoad` returns another route, which the router reports as "guardsResult is [VPI(c:'about')]"
- **THEN** Details read "redirected to about by a guard" and the new navigation has its own row

#### Scenario: Target not readable [unit]
- **WHEN** the router's text holds a route whose path cannot be read
- **THEN** it reads "redirected by a guard"

#### Scenario: Unknown route [e2e]
- **WHEN** the user navigates to `/nope`
- **THEN** Details read "cancelled: no route matches"

#### Scenario: Old route restored after an error [unit]
- **WHEN** a cancel event with "guardsResult is true" follows an error event with the same id
- **THEN** no row says "no route matches" and the failed row stays as it was

#### Scenario: Unknown reason [unit]
- **WHEN** a cancel event has the reason "guardsResult is [object Object]"
- **THEN** it reads "cancelled"

#### Scenario: Aurelia 1 guard says no [unit]
- **WHEN** a cancel event of Aurelia 1 has `guard: "canActivate of UserDetail"`
- **THEN** Details read "cancelled by canActivate of UserDetail"

#### Scenario: Aurelia 1 page refuses to leave [unit]
- **WHEN** a cancel event of Aurelia 1 has `guard: "canDeactivate of Home"`
- **THEN** the line reads "cancelled by canDeactivate of Home"

### Requirement: Route detail
Selecting a route SHALL show its details in read-only facts lists (see `devtools-panel` "Detail facts"): Route (Path only when it differs from the header name; Final path only when it differs from Path; Component; Title only when it differs from the header name; each only when set), Params, Query params and Data, each section only when it has entries, values without quotes. With no manual selection, the deepest active route SHALL be selected automatically after each navigation.

#### Scenario: Params of the selected route
- **WHEN** the page is on `/users/2` and the user selects the `users/:id` treeitem
- **THEN** the region "Params" lists `id` with the value `2` without quotes, and the region "Route" contains `users/2` and `user-detail`

#### Scenario: No empty sections [unit]
- **WHEN** a route without params, query or data is selected
- **THEN** there is no "Params", "Query params" or "Data" region and no "No params" text

#### Scenario: Read-only values
- **WHEN** the route detail is shown
- **THEN** no value in it is editable

#### Scenario: Stale selection
- **WHEN** the user selected `users/:id` and the page then navigates to `/about`
- **THEN** the detail keeps the last values, shows "Route is no longer active" and a "Select current route" button that selects `about`

#### Scenario: No repeated route facts [unit]
- **WHEN** a route with path `about`, finalPath `about` and title equal to its header name `about` is selected
- **THEN** the Route facts have no Path, no Final path and no Title row

### Requirement: Select in Components
The detail toolbar SHALL have a "Select in Components" button. For an active route, it SHALL switch to the Components tab and select the route's component by its component id. For an inactive route, it SHALL be `aria-disabled="true"` with the reason in its title.

#### Scenario: Jump to the routed component
- **WHEN** the `users/:id` route is active and selected, and the user activates "Select in Components"
- **THEN** the Components tab has `aria-selected="true"` and the selected tree node is `user-detail`

#### Scenario: Inactive route
- **WHEN** an inactive route is selected
- **THEN** "Select in Components" has `aria-disabled="true"` and the title "Route is not active"

### Requirement: Navigate input
The tab SHALL have a text input labelled "Navigate to path" and a Go button. Enter or Go SHALL call the hook's `routerLoad` with the trimmed value, passed only as a JSON-serialised argument. An empty value SHALL disable Go.

#### Scenario: Navigate to /users/2
- **WHEN** the user fills "Navigate to path" with `/users/2` and presses Enter
- **THEN** the inspected page's URL matches `/users/2$` (`expect(page).toHaveURL`)

#### Scenario: Empty input
- **WHEN** the input is empty or whitespace
- **THEN** Go is disabled and Enter does nothing

#### Scenario: Input is not evaluated as code
- **WHEN** the user enters `'); alert(1); ('`
- **THEN** the host's eval string contains the value only as a `JSON.stringify` literal argument (unit test on the host)

### Requirement: Navigate result line
After a Navigate call, a navigation that is cancelled SHALL show the muted line "Navigation to <path> was cancelled" under the input, followed by the reason when it is known (": no route matches"), or "Navigation to <path> was " with the redirect sentence of History. A failed navigation SHALL show "Navigation to <path> failed: <message>" with `role=alert`. The next edit SHALL clear the line; the check of the new text takes its place.

#### Scenario: Failed navigation via input
- **WHEN** the user navigates to `/users/fail` through the input
- **THEN** an alert line containing "Navigation to /users/fail failed" is shown under the input

#### Scenario: Cancelled navigation via input [e2e]
- **WHEN** the user navigates to `/nope` through the input on Aurelia 2
- **THEN** the muted line reads "Navigation to /nope was cancelled: no route matches", and "Navigation cancelled: no route matches" is announced

#### Scenario: Line clears on edit
- **WHEN** a result line is shown and the user types in the input
- **THEN** the result line is removed, and the check of the new text shows its own line

### Requirement: No-router empty state
When no app of the inspected frame has a router, the Router tab SHALL NOT be in the tab list (see `devtools-panel` "Tabs the page can use"). When the tab is still shown while that is unknown and the snapshot status is `no-router`, the tab SHALL show the normal notice "No router registered", not an error, without header, Navigate bar, sub tabs or tree.

#### Scenario: Fixture without router
- **WHEN** the fixture is loaded with `?noRouter`
- **THEN** the panel has no Router tab

#### Scenario: Snapshot says no router [unit]
- **WHEN** the Router tab is active and `getRouterSnapshot` answers `no-router`
- **THEN** the text "No router registered" is visible, there is no `role=tree` and no `role=alert`

### Requirement: Unsupported state
When the snapshot status is `unsupported` (`router-direct`), the tab SHALL show the title "This router is not supported" and the text "The Router tab reads @aurelia/router. Components, Timeline and the other tabs work as usual." The tab SHALL stay visible. An Aurelia 1 app without a router SHALL say "This app does not use aurelia-router. Configure it with configureRouter to inspect routes."

#### Scenario: router-direct page
- **WHEN** the host reports `status: 'unsupported'` (unit test with a fake host)
- **THEN** the title "This router is not supported" and the text naming @aurelia/router are shown, and the Router tab is still in the tab list

#### Scenario: Aurelia 1 snapshot (unit)
- **WHEN** the host returns a snapshot with `version: 1` and the active route is selected
- **THEN** the Hooks region is shown and Open in Sources is enabled

### Requirement: Aurelia 1 hooks section
For a snapshot with `version: 1` the detail SHALL show the Hooks section. A pipeline entry's owner SHALL read "<owner> (pipeline)". For a route with `hooks: null` the section SHALL say "Hooks are shown while this route is active." and Open in Sources SHALL be `aria-disabled` with the title "Open the route first: Aurelia 1 keeps only the active route's component". "Not supported in Aurelia 1" SHALL NOT appear.

#### Scenario: Inactive route [unit]
- **WHEN** the host returns a `version: 1` snapshot and an inactive route is selected
- **THEN** the Hooks region says "Hooks are shown while this route is active." and Open in Sources has that title

#### Scenario: Root route [unit]
- **WHEN** the host returns a `version: 1` snapshot whose root has no component and `/` is selected
- **THEN** Open in Sources is `aria-disabled` with the title "The root route has no component"

#### Scenario: Pipeline owner [unit]
- **WHEN** `/` is selected and its hooks hold `authorize` owned by `AuthorizeStep` with `source: 'pipeline'`
- **THEN** the row reads `authorize` with "AuthorizeStep (pipeline)"

#### Scenario: Fixture [e2e]
- **WHEN** on the v1 fixture the Router tab navigates to `/users/1` and selects `users/:id`, then `/`
- **THEN** Hooks lists `canActivate` and `activate` of `UserDetail` and Open in Sources is enabled; `/` shows `app`, lists `authorize` with "AuthorizeStep (pipeline)" and its Open in Sources is enabled; `reports` says "Hooks are shown while this route is active."

### Requirement: Per-pane error with Retry
When a snapshot call returns `{ error }`, the tab SHALL show an error notice with `role=alert` and a Retry button in the affected pane, and keep the last good header. Retry SHALL request the snapshot again.

#### Scenario: Snapshot error and retry
- **WHEN** the host returns `{ error: 'boom' }` once and then a valid snapshot (unit test with a fake host)
- **THEN** an alert containing "boom" and a Retry button is shown, and activating Retry renders the tree

### Requirement: Narrow layout
At a tab width below 720 px, the panes SHALL stack vertically. Below 400 px, the tree's component column SHALL be hidden. At no width SHALL the tab scroll horizontally.

#### Scenario: 380 px wide panel
- **WHEN** the panel viewport is 380 px wide and the Router tab is shown
- **THEN** `scrollWidth <= clientWidth` holds for the tab root, and the component column of the tree rows is not visible

### Requirement: Route search
While the Routes sub tab is shown, a search row under the sub tabs SHALL hold a search box (`aria-label` and placeholder "Find route", `aria-describedby` naming the count) and, while it has text, the match count and previous and next buttons. Typing SHALL filter the tree in place, case-insensitively, after 150 ms, on path text, component name and badge words, keeping ancestors of matches visible.

#### Scenario: Filter by text
- **WHEN** the user types `user` in "Find route" on `/users/1` (bridged panel e2e)
- **THEN** the treeitem `users/:id` is visible, `about` is not, and the count in the search row shows the number of matches

#### Scenario: No match
- **WHEN** the user types `xyz`
- **THEN** the tree area shows `No routes match "xyz".` with a "Clear search" button, previous and next have `aria-disabled="true"`, and the detail keeps the selected route

#### Scenario: Snapshot refresh keeps the filter
- **WHEN** a filter is applied and a navigation refreshes the snapshot (unit test with a fake host)
- **THEN** the filter stays applied and the count reflects the new tree

### Requirement: Search match cycling
In the search box, Enter SHALL select the next match and Shift+Enter the previous one, wrapping at both ends. The previous and next buttons SHALL do the same. Moving to a match SHALL select the route and scroll it into view, but SHALL keep focus in the search box. It SHALL NOT navigate the page or open Sources. Before the first move the count SHALL show the total. After a move it SHALL show `current / total`.

#### Scenario: Enter cycles and wraps
- **WHEN** "Find route" has `user` with two or more matches and the user presses Enter once per match plus one more time (bridged panel e2e)
- **THEN** the selected treeitem changes on each press, returns to the first match after the last, the count matches `/\d+ \/ \d+/`, and the page URL is unchanged

#### Scenario: Shift+Enter from the first match wraps to the last
- **WHEN** the first match is current and the user presses Shift+Enter (unit test on the shared cycling helper)
- **THEN** the last match becomes current

#### Scenario: Escape
- **WHEN** the search box has text and the user presses Escape twice
- **THEN** the first Escape clears the text and the second moves focus to the tree

### Requirement: Route row badges
A tree row SHALL show a `lazy` badge for a lazy route, before the component badge. A lazy route that has not loaded SHALL show the component badge `(not loaded)`, except the Aurelia 1 root, whose right column stays empty. A redirect route SHALL show the badge `→ <redirectTo>` with the accessible word `redirects to <redirectTo>`. The markers SHALL be text and part of the treeitem's accessible name.

#### Scenario: Lazy route before and after loading
- **WHEN** the fixture is on `/users/1`, and then navigates to `/reports` (bridged panel e2e)
- **THEN** before, the `reports` treeitem's accessible name contains `lazy` and `not loaded`; after, it contains `lazy` and `report-page`

#### Scenario: Redirect row
- **WHEN** the Routes tree is shown on the fixture
- **THEN** the `old-users` treeitem's accessible name contains `redirects to users/1`

### Requirement: Single click only selects a route
A single click on a route row SHALL only select it. A double click SHALL keep its existing job of prefilling the Navigate input, also where the button reads "Navigate". Neither SHALL navigate the page or open Sources.

#### Scenario: Click does not navigate
- **WHEN** the user clicks the `about` treeitem once while the page is on `/users/1` (bridged panel e2e)
- **THEN** `about` is selected, the page URL is still `/users/1`, and no source-navigation call was made

### Requirement: Config section
The route detail SHALL show a read-only Config section after the Route section, as a list of names and plain values (no quotes), with the settings that differ from the router's defaults plus `id`, `redirectTo` and `fallback` when the snapshot carries them. A setting without a value SHALL be left out. With nothing to list and no read error the section SHALL NOT be rendered. For a redirect route, the Route section SHALL omit the `component` row.

#### Scenario: Setting without a value [unit]
- **WHEN** a route has an empty `id`, no `fallback` and otherwise defaults
- **THEN** there is no region "Config"

#### Scenario: Config of users/:id
- **WHEN** the user selects `users/:id` (bridged panel e2e), whose settings are all defaults
- **THEN** there is no region "Config"

#### Scenario: Config of a redirect
- **WHEN** the user selects `old-users`
- **THEN** the region "Config" contains `redirectTo` with `users/1` and no `viewport` row, and the region "Route" has no `component` row

### Requirement: Hooks section
The route detail SHALL show a Hooks section after Config, with a count in its header. Each implemented hook SHALL be a row with the hook name, its owner (`<ClassName> (lifecycle)` for lifecycle hooks) and an Open in Sources button. With no hooks the section SHALL NOT be rendered. For a lazy route that has not loaded it SHALL show "Hooks are known after the route loads.", and for a redirect route "Redirect routes have no component".

#### Scenario: Hooks of users/:id
- **WHEN** the user selects `users/:id` (bridged panel e2e)
- **THEN** the region "Hooks" contains a `canLoad` row with owner `user-detail` and a row whose owner ends in `(lifecycle)`

#### Scenario: Lazy not loaded
- **WHEN** the user selects `reports` before visiting it
- **THEN** the region "Route" shows `(lazy, not loaded)` and the region "Hooks" shows "Hooks are known after the route loads."

#### Scenario: No hooks
- **WHEN** the selected node has `hooks: []` (unit test with a fake host)
- **THEN** there is no Hooks section

### Requirement: Open route source in Sources
The detail toolbar SHALL offer Open in Sources for the route component (`aria-label` "Open <component> in Sources", `aria-keyshortcuts` "Alt+O"). Each hook row and a function fallback row SHALL offer one too (`aria-label` "Open <hook> of <owner> in Sources"), then Open in editor for the same function. Open in Sources SHALL evaluate `inspect()` on what `getRouteSource` returns. For a lazy route not loaded yet or a redirect, it SHALL be `aria-disabled` with the reason as `title`.

#### Scenario: Eval string
- **WHEN** `openRouteSource('/users/:id', 0)` is called on the host (unit test)
- **THEN** the evaluated string calls `inspect(` on the hook's `getRouteSource` with the JSON-encoded route id and `0`, and contains no other page-derived text

#### Scenario: Sources opens in real DevTools
- **WHEN** a route is selected in the Router tab of the real DevTools panel and the user activates Open in Sources (real DevTools over CDP, `store-devtools.spec.ts` pattern)
- **THEN** the DevTools Sources panel becomes the selected panel and, with the fixture's source maps, shows `user-detail.ts`, never the bundle or `@aurelia/*`

#### Scenario: Disabled for a lazy route that has not loaded
- **WHEN** the user selects `reports` before visiting it
- **THEN** the toolbar Open in Sources button has `aria-disabled="true"` and `title` "Component is not loaded yet", and activating it makes no host call

#### Scenario: Lifecycle hook method opens in Sources
- **WHEN** the user activates Open in Sources on a `(lifecycle)` hook row in real DevTools (manual check)
- **THEN** Sources opens on the lifecycle class's method

### Requirement: Open in Sources failure line
When opening a route source fails, the detail SHALL show an inline `role=alert` line under the toolbar, `Could not open <name> in Sources: <message>`. The line SHALL clear on the next selection.

#### Scenario: Failure shown and cleared
- **WHEN** the host returns `{ error: 'boom' }` for an open (unit test with a fake host), and the user then selects another route
- **THEN** an alert containing "boom" is shown, and it is gone after the new selection

### Requirement: Per-section errors in the route detail
When the snapshot marks the config or the hooks of a node as unreadable, only that section SHALL show an error notice with Retry. The other sections SHALL render normally. Retry SHALL request the snapshot again.

#### Scenario: Hooks unreadable
- **WHEN** the host returns a node whose `hooksError` is set (unit test with a fake host)
- **THEN** the region "Hooks" contains an alert and a Retry button, the region "Config" renders its rows, and Retry calls `getRouterSnapshot` again

### Requirement: Router tab keyboard shortcuts
While the Router tab is the visible tab, and with focus anywhere in the panel document, Ctrl/Cmd+F SHALL switch to the Routes sub tab and focus and select the search box, and Alt+O and Alt+C SHALL press Sources and Select in Components of the selected route as "A key presses the visible button" says. The keys SHALL do nothing while the Router tab panel is hidden. Shift+Enter in the tree keeps its meaning. The tab SHALL NOT bind Alt+F, Ctrl+Shift+F, F3 or Ctrl+G.

#### Scenario: Ctrl+F with focus on the tab bar
- **WHEN** focus is on the Router tab button and the user presses Ctrl+F (bridged panel e2e)
- **THEN** the searchbox "Find route" has focus

#### Scenario: Ctrl+F in real DevTools
- **WHEN** the Router tab is shown in the real DevTools panel and Ctrl+F is pressed with focus in the tab (real DevTools over CDP)
- **THEN** "Find route" has focus

#### Scenario: Alt+O opens the route component
- **WHEN** `users/:id` is selected and Alt+O is pressed with focus on the splitter (unit test with a fake host)
- **THEN** `openRouteSource` is called once with that route's id and no target, and the inspector's `openInSources` is not called

#### Scenario: Hidden Router tab ignores shortcuts
- **WHEN** the Components tab is visible and Alt+O or Ctrl+F is pressed (unit test)
- **THEN** the Router tab makes no host call and does not move focus

#### Scenario: Reserved keys left alone
- **WHEN** Alt+F, Ctrl+Shift+F, F3 or Ctrl+G is pressed in the Router tab (unit test)
- **THEN** the tab does not call `preventDefault` and changes no state

#### Scenario: No Chrome shortcut clash
- **WHEN** Alt+F, Ctrl+Shift+F, F3 and Ctrl+G are pressed in the real Router tab (manual check)
- **THEN** Chrome and DevTools handle them as usual

### Requirement: Search announcements
Search results SHALL be announced through the shared polite live region only on a next or previous move ("Match 2 of 5: users/:id") and on zero matches ("No routes match xyz"), not on every keystroke.

#### Scenario: Typing is silent
- **WHEN** the user types `us` in "Find route" and then presses Enter (unit test)
- **THEN** the live region is unchanged after typing and reads "Match 1 of N: ..." after Enter

### Requirement: Search row at narrow widths
Below 320 px tab width, the count SHALL drop the total (with the total in `title`). Below 400 px the `lazy` badge SHALL stay visible while the component badge is hidden. The search box, and previous and next while searching, SHALL stay visible at every width, and neither the tab nor the search and checkbox rows SHALL scroll horizontally.

#### Scenario: 380 px wide panel
- **WHEN** the panel viewport is 380 px wide on the Routes sub tab (bridged panel e2e)
- **THEN** `scrollWidth <= clientWidth` holds for the tab root, "Find route" is visible, "Previous match" and "Next match" appear once text is typed, and the `reports` row's `lazy` badge is visible

### Requirement: Show a component's route from another tab
The Router tab SHALL expose `showComponentRoute(componentId)`: it SHALL switch to the Routes view, clear a search that hides the target, select the route node whose `componentId` matches, scroll it into view and focus it. When no node matches it SHALL select the current route and announce "This component has no route of its own. Showing the current route.".

#### Scenario: Matching node [unit]
- **WHEN** `showComponentRoute('aui-7')` runs and a route node has `componentId` `aui-7`
- **THEN** that node is selected and focused in the Routes view

#### Scenario: No matching node [unit]
- **WHEN** `showComponentRoute('aui-99')` runs and no node has that component
- **THEN** the current route is selected and the fallback sentence is announced

### Requirement: Show a navigation from another tab
The Router tab SHALL expose `showNavigation({ id?, path? })`: with an `id` that a History item has, it SHALL switch to History and select that item (`aria-selected="true"`) and focus it; else, with a `path` (query and hash removed) that a route matches, it SHALL switch to Routes and select that route; else it SHALL select the current route and announce "This navigation is no longer in the Router history. Showing the current route.".

#### Scenario: By navigation id [unit]
- **WHEN** History has an item with id 4 and `showNavigation({ id: 4, path: 'users' })` runs
- **THEN** History is shown with item 4 selected and focused

#### Scenario: By path [unit]
- **WHEN** no History item has id 9 and `showNavigation({ id: 9, path: 'about?page=2#top' })` runs
- **THEN** the path `about` is tested and Routes is shown with the `about` route selected

#### Scenario: Neither [unit]
- **WHEN** nothing matches
- **THEN** the current route is selected and the sentence is announced

### Requirement: Refresh routes
On the Routes view the status bar SHALL hold the shared Refresh button ("Refresh routes", "Read routes again from the page"); on History it SHALL hold none, and History ends its row with Clear history. Refresh routes SHALL reload the route tree and the current route and announce "Routes reloaded" once that read's answer is shown; a read that a newer read overtook, or that did not run because the tab is hidden, SHALL announce nothing. History SHALL not be cleared or reloaded.

#### Scenario: Refresh [unit]
- **WHEN** the user activates "Refresh routes"
- **THEN** the route snapshot is pulled once, "Routes reloaded" is announced and History keeps its items

#### Scenario: Overtaken refresh [unit]
- **GIVEN** a Refresh routes read is still waiting for the page
- **WHEN** the user activates "Refresh routes" again and the second read answers first
- **THEN** "Routes reloaded" is announced once, for the second read, and the first read's late answer announces nothing

### Requirement: Use in Navigate
Where "Navigate goes at once" does not apply, the route detail toolbar SHALL offer "Use in Navigate" after "Select in Components", which puts the selected route's path into "Navigate to path" (the active route's resolved path, otherwise its pattern) and focuses it, without navigating. Shift+Enter in the route tree SHALL do nothing. Aurelia 1 and Aurelia 2.

#### Scenario: Use a route [unit]
- **WHEN** the active `users/:id` route (at `/users/2`) is selected and the user activates "Use in Navigate"
- **THEN** "Navigate to path" contains `/users/2` and has focus

#### Scenario: Aurelia 1 [e2e]
- **WHEN** the user double-clicks the `about` route on the Aurelia 1 fixture
- **THEN** "Navigate to path" contains `/about` and the page does not navigate

### Requirement: Navigate goes at once
A route whose pattern and parents have no parameter and no wildcard SHALL have the button "Navigate" in the place of "Use in Navigate", with the title "Go to <path> in the page". It SHALL show the path in the field and go there like Go, with the same result line. The root row and a lazy route whose path is not known yet SHALL keep "Use in Navigate". A double-click and Alt+Enter SHALL still only fill the field. Aurelia 1 and Aurelia 2.

#### Scenario: No parameter [unit]
- **WHEN** `about` is selected and the user presses "Navigate"
- **THEN** `routerLoad` is called once with `/about`

#### Scenario: Parameter in a parent [unit]
- **WHEN** the child `posts` of `users/:id` is selected
- **THEN** the button reads "Use in Navigate"

#### Scenario: Path not known yet [unit]
- **WHEN** the root row or a "(lazy)" route is selected and the user activates the button
- **THEN** it reads "Use in Navigate" and `routerLoad` is not called

#### Scenario: In Chrome [e2e]
- **WHEN** `about` is selected and "Navigate" pressed, on both fixtures
- **THEN** the page is at `/about`

### Requirement: Navigate to the open path on Aurelia 1
The Aurelia 1 router starts no navigation for the path that is already open and sends no event. Go, Enter and "Navigate" SHALL then end as after a navigation that arrived, without an error, as soon as a new snapshot shows that path as current and no navigation running. A path that is not open and does not start within 5 s SHALL still be reported as "Navigation to <path> did not start".

#### Scenario: Open route [unit]
- **WHEN** the Aurelia 1 page is at `/about` and the user goes to `/about`
- **THEN** the tab is no longer busy after the next snapshot and shows no error

#### Scenario: Two quick clicks [unit]
- **WHEN** a second click on "Navigate" comes while the first navigation runs
- **THEN** the tab stops waiting once that navigation arrived, without an error

### Requirement: Check match
While the user types in the Navigate field, a check SHALL call the hook's `testRoute` with the trimmed value and show the existing result lines ("Matches …", "Redirects to …", "No route matches …", "Could not check …") under the field. An empty field SHALL show nothing. There SHALL be no button and no key for it. Checking SHALL NOT navigate and SHALL NOT change the selection of the tree.

#### Scenario: Check /users/2 [e2e]
- **WHEN** the user types `/users/2?tab=info`
- **THEN** the line reads "Matches users/:id · id = 2 · query tab = info" and the page URL and `history.length` are unchanged

### Requirement: Full paths always
Route tree rows SHALL show the joined configured path of their ancestors and themselves; the root stays `(root)` and an empty child path shows the parent path plus `(default)`. There SHALL be no "Show full paths" checkbox.

#### Scenario: Nested route [unit]
- **WHEN** the tree shows a nested route `users` > `:id`
- **THEN** its row reads `users/:id` and no "Show full paths" control exists

### Requirement: Plain route values
Route detail values SHALL not show internal component ids (" (aui-N)"); the current path button's title SHALL label "URL" and "Title"; on Aurelia 1 the root's right column SHALL be empty instead of "(not loaded)".

#### Scenario: Component value [unit]
- **WHEN** the detail shows a route whose component is `home-page` with id `aui-32`
- **THEN** the value reads `home-page`

### Requirement: Aurelia 1 root route source
On Aurelia 1 the root `/` SHALL offer Open in Sources and Open in editor as on Aurelia 2 when it has a component (the app root, router-inspection "Aurelia 1 root route component"); without a component both SHALL be `aria-disabled` with the title "The root route has no component".

#### Scenario: Root route with the app component [unit]
- **WHEN** the host returns a `version: 1` snapshot whose root has component `app` and `/` is selected
- **THEN** Open in Sources is enabled with the label "Open app in Sources"

### Requirement: Nested Check match result
Check match SHALL join nested patterns with "/" and list the params of every level, say "Matches <route> · open <route> to check <rest>" when the route is not open, "Matches <route> · <rest> is ignored: <route> has no child routes" when it has none (Aurelia 1 only), and "Matches <route> · no route in <route> matches <rest>" when the child router has no match (on Aurelia 2 also for a route without child routes).

#### Scenario: Result lines [unit]
- **WHEN** `describeTest` gets a nested result, a `rest` result for a closed route, for an open route without child router, and a child result with `route: null`
- **THEN** the four lines above are produced

#### Scenario: Check from the child route [e2e]
- **WHEN** the v1 fixture is on `/reports/q1` and Check match runs for `/reports/q2`
- **THEN** the line reads "Matches reports/:quarter · quarter = q2"

#### Scenario: Check from another route [e2e]
- **WHEN** the v1 fixture is on `/about` and Check match runs for `/reports/q2`
- **THEN** the line reads "Matches reports · open reports to check q2"

### Requirement: Check match splits by what the parent matched
Check match SHALL take the part of the path a parent route matched as the path without the `rest` that parent passed to its child router, not by counting pattern segments, so optional and star params in a parent route do not move the split. The hook SHALL keep `rest` on an Aurelia 1 level that also has a `child`. Without a parent `rest`, the segment count SHALL apply as before.

#### Scenario: Optional param in the parent [unit]
- **GIVEN** a test result with parent route `reports/:quarter?`, `rest` `missing`, and a child with `route: null`
- **WHEN** the path `/reports/missing` is described
- **THEN** the line ends with "no route in reports/:quarter? matches missing"

#### Scenario: Redirect under an optional param [unit]
- **GIVEN** a test result with parent route `reports/:quarter?`, `rest` `old`, and a child that redirects to `summary`
- **WHEN** the path `/reports/old` is described
- **THEN** the line reads "Redirects to /reports/summary"

#### Scenario: Aurelia 1 rest kept [unit]
- **WHEN** `testRoute` runs on an Aurelia 1 router whose open child router answers the rest `q2`
- **THEN** the result has `rest: "q2"` and the child's answer

### Requirement: Check match on an Aurelia 2 child route
On Aurelia 2, Check match SHALL name every level of an open child route the way it does on Aurelia 1, and SHALL say "open <route> to check <rest>" when the parent route is not open.

#### Scenario: Open parent [e2e]
- **WHEN** the v2 fixture is on `/reports/q1` and the user checks `/reports/q2`
- **THEN** the line reads "Matches reports/:quarter · quarter = q2"

#### Scenario: Closed parent [e2e]
- **WHEN** the v2 fixture is on `/about` and the user checks `/reports/q2`
- **THEN** the line reads "Matches reports · open reports to check q2"

#### Scenario: Child level error [unit]
- **WHEN** the child level of a route test carries `error: 'boom'` for the rest `q2` of `reports`
- **THEN** the line reads "Matches reports · reports could not check q2: boom"

### Requirement: Load without a router
When the page has no router, Load SHALL show "This page has no router." and SHALL NOT say the navigation was cancelled. Aurelia 1 and Aurelia 2.

#### Scenario: No router [unit]
- **WHEN** `routerLoad` returns `{ error: 'no-router' }` for `/users`
- **THEN** the Router tab shows "This page has no router."

#### Scenario: Hook answer [unit]
- **WHEN** `routerLoad` runs with app records that have no router, for an Aurelia 2 and an Aurelia 1 record
- **THEN** it returns `{ error: 'no-router' }`

### Requirement: Another app's router state is forgotten
When the inspected tab loads a page of another origin, the Router tab SHALL clear the picked route, the Navigate text, the last navigate result and the history, and read the new page's routes. A reload of a page of the same origin SHALL keep them.

#### Scenario: Origin change [unit]
- **WHEN** a route is picked, Navigate holds `/users/2`, two history rows exist and the page navigates first within the same origin and then to another origin (the first origin read failing once)
- **THEN** everything stays after the same-origin navigation, and after the other origin the deepest active route is selected, Navigate is empty, the history is empty and there is no result

#### Scenario: v2 to v1 in one tab [e2e]
- **WHEN** Navigate holds `/users/2` on the v2 fixture and the tab goes to the v1 fixture
- **THEN** the Navigate field is shown empty

### Requirement: Navigation start times are released
The Router tab SHALL drop a navigation's start time when its end or error event arrives, so the start map holds only navigations still running.

#### Scenario: Many navigations [unit]
- **WHEN** 50 navigations start and end
- **THEN** no start time is kept and each end row shows its duration

### Requirement: Router counts in the status bar
The status bar SHALL show "N routes" on the Routes sub tab and "N navigations" on the History sub tab. The search row SHALL show the route matches ("N matches", then "k of N" after a step) while Find route has text. The status bar's Refresh SHALL show only on the Routes sub tab.

#### Scenario: Routes [unit]
- **WHEN** the Routes sub tab shows a tree of 6 routes
- **THEN** the status bar reads "6 routes" and holds "Refresh routes"; on History it holds no Refresh

### Requirement: Quiet hook rows
The Hooks section count stays in the faint section-count colour. The compact Sources button of a hook row SHALL be visible only while the row is hovered or has focus inside, staying in the tab order (opacity, not display). The Check match failure SHALL read "Could not check".

#### Scenario: Hidden until hover [unit]
- **WHEN** the route detail lists hook rows and none is hovered or focused
- **THEN** each row's Sources button is in the DOM and in the tab order, with zero opacity

### Requirement: Route fact labels
The Route facts SHALL use sentence-case labels "Path", "Final path", "Component" and "Title", like the other tabs' facts. Params, Query params and Data SHALL keep the app's own keys as labels.

#### Scenario: Sentence case [unit]
- **WHEN** a route with path `users/:id`, component `user-detail` and title `User` is selected under the header name `users`
- **THEN** the Route facts read "Path users/:id", "Component user-detail" and "Title User"

### Requirement: History Details full text
Each History row's Details cell SHALL carry its full Details text as its title, so a cut-off text can be read on hover.

#### Scenario: Title [unit]
- **WHEN** a History row's Details read "8 ms · redirected from /old-users · by link or code"
- **THEN** its Details cell has that text as its title

### Requirement: Older History item shows its route
Selecting a History item SHALL select the active route whose final path equals the item's instructions; when none is active, it SHALL select the route that the item's path matches now (a dry-run match, no navigation); with no match it SHALL announce "No route matches this navigation now." and keep the detail. An answer that arrives after another item was selected SHALL be ignored.

#### Scenario: Older navigation [unit]
- **WHEN** History holds `about` and then `users/2`, and the user selects the `about` item
- **THEN** the `about` route is selected and its detail shows

#### Scenario: Nothing matches [unit]
- **WHEN** the selected item's path matches no route now
- **THEN** "No route matches this navigation now." is announced and the selection stays

#### Scenario: Late answer [unit]
- **WHEN** the match for one item arrives after another item was selected
- **THEN** the later item's route stays selected

### Requirement: Current path keeps its width
The current path button in the Navigate row SHALL NOT shrink while the Navigate input can; it SHALL be cut with an ellipsis only when its text is wider than 40% of the row.

#### Scenario: Default width [e2e]
- **WHEN** the Router tab is shown at 1280 px on `/about`
- **THEN** the path button shows "/about" in full (its `scrollWidth` is not above its `clientWidth`)

### Requirement: Home route from History
Selecting an older History row whose path is "/" (or empty) SHALL select the route that a dry Check match of "/" finds, on Aurelia 1 and 2; the Timeline "Show in Router" fallback SHALL find it the same way.

#### Scenario: Page load row [unit]
- **GIVEN** History holds the "/" page load and a later navigation to `about`, which is current
- **WHEN** the user selects the "/" row
- **THEN** the home route is selected and "No route matches this navigation now." is not announced

### Requirement: Router config defaults
The defaults left out of Config SHALL be, on Aurelia 2, `viewport` default, `transitionPlan` replace, `caseSensitive` false and `nav` true, and on Aurelia 1, `viewport` default, `transitionPlan` no-change, `caseSensitive` false and `nav` false.

#### Scenario: Aurelia 1 nav [unit]
- **WHEN** an Aurelia 1 route has `nav: true` and otherwise defaults
- **THEN** Config lists only `nav` with the value `true`

#### Scenario: Aurelia 2 transition plan [unit]
- **WHEN** an Aurelia 2 route has `transitionPlan: 'invoke-lifecycles'` and otherwise defaults
- **THEN** Config lists only `transitionPlan` with the value `invoke-lifecycles`

### Requirement: Router shortcuts stay in the panel
A key that acts on the Router tab (Ctrl/Cmd+F, Alt+O, Alt+C, Ctrl/Cmd+L) SHALL be handled on `window` in the capture phase and SHALL be stopped from reaching the DevTools keyboard forwarder on `document`, which would otherwise open the DevTools Find bar and take focus from "Find route". Other keys SHALL pass on unchanged.

#### Scenario: Forwarder sees only keys the tab leaves alone [unit]
- **WHEN** a `document` keydown listener stands in for the DevTools forwarder and Ctrl+F, Alt+C and Ctrl+G are pressed in the visible Router tab
- **THEN** "Find route" has focus and the forwarder sees only Ctrl+G

### Requirement: Routes read again once the new app started
The Router tab's read right after the inspected tab moves to another app can come before that app has started and answer "no router". The Router tab SHALL read its routes again whenever the panel reads the app list and an app has a router, and SHALL drop the answer of an older read when a newer read was started.

#### Scenario: Read again once the app list has a router [unit]
- **WHEN** the panel reads the app list once without a router and once with an app that has a router
- **THEN** the Router tab reads its routes once, after the second read

#### Scenario: Older answer dropped [unit]
- **WHEN** a routes read answers "no router" after a newer read has answered with routes
- **THEN** the Router tab keeps the newer routes and its selection

### Requirement: Parameter ready to type in Navigate
"Use in Navigate" SHALL have the title "Put this route in Navigate, then press Enter". When it puts a pattern into the field, the first parameter SHALL be selected, so typing replaces it.

#### Scenario: Parameter [unit]
- **WHEN** the inactive route `users/:id` is selected and the user activates "Use in Navigate"
- **THEN** the field holds `/users/:id` with `:id` selected, and typing 2 gives `/users/2`

### Requirement: Selected navigation explains itself
Selecting a History row that failed, was cancelled or was redirected SHALL show its sentence (see "Routes says how the last navigation ended") as the first line of the route detail, wrapped and never cut. Final path, Params, Query params and Data SHALL be hidden unless the selected navigation is the current one; Component, Hooks, Open in Sources and Open in editor SHALL stay. The result line of another navigation SHALL go.

#### Scenario: Failed on the open pattern [e2e]
- **WHEN** `users/1` is open, a navigation to `users/fail` failed and the user selects its row
- **THEN** the first line reads "/users/fail failed: User fail could not be loaded", and neither `users/1` nor the id 1 is shown

#### Scenario: Current navigation [unit]
- **WHEN** the user selects the row of the navigation that led to the open page
- **THEN** its Final path and Params are shown and there is no such line

#### Scenario: Picked in the tree [unit]
- **WHEN** the user selects the active route in the Routes tree
- **THEN** all its values are shown

### Requirement: Look of History rows
The path of a navigation SHALL start with a slash, "/" for the home route. Details SHALL get the free width and Path as much as the longest path needs, at most half of the row, unless the user set a width for Details or hid it. A path that is cut SHALL be readable on hover. A failed row SHALL be in the error colour, a redirected or cancelled one SHALL NOT.

#### Scenario: Failed navigation [unit]
- **WHEN** the navigation to `users/fail` failed
- **THEN** its row shows "/users/fail" and has the class of a failed row

#### Scenario: Home route [unit]
- **WHEN** the page navigates to the home route
- **THEN** its row shows the path "/"

### Requirement: History opens on what happened last
When History is shown with rows and none is selected, the newest navigation SHALL be selected. When the newest one is only the target of a redirect that arrived, or the router's own way back after a failure, the redirected or failed navigation just before it SHALL be selected. A new navigation SHALL NOT change the selection. When the user chose no row, the Routes view SHALL have its own selection back.

#### Scenario: After a guard redirect [unit]
- **WHEN** `/admin` was redirected by a guard to `/orders`, which has its own row, and the user opens History
- **THEN** the row of `/admin` is selected and the first line of the detail tells the reason

#### Scenario: After a failure [unit]
- **WHEN** `/users/fail` failed, @aurelia/router went back to `/users/2`, and the user opens History
- **THEN** the row of `/users/fail` is selected

#### Scenario: Plain navigation [unit]
- **WHEN** the newest navigation is `/about`
- **THEN** its row is selected

#### Scenario: Back to Routes without a choice [unit]
- **WHEN** the user opens History, chooses no row and goes back to Routes
- **THEN** the route selected before is selected again, and without one Routes follows the open page

### Requirement: Routes says how the last navigation ended
When the last navigation was redirected, cancelled or failed, Routes SHALL show its sentence in one line under the Navigate field, as a link to its History row, until the next normal navigation; the router's own way back to the old route SHALL NOT count as one. When a redirect's target did not arrive either, the line SHALL tell that. It SHALL NOT show while the field has a line of its own. A redirect that the app's routes ask for SHALL NOT show it. Aurelia 1 and Aurelia 2.

#### Scenario: Redirect [unit]
- **WHEN** `/invoices` was redirected to `orders` by the only `canLoad` on the way, of `invoice-list`
- **THEN** the line reads "/invoices redirected to orders by canLoad of invoice-list" and leads to its History row

#### Scenario: Next navigation [unit]
- **WHEN** a normal navigation follows
- **THEN** the line is gone

#### Scenario: Way back after a failure [e2e]
- **WHEN** `/users/fail` failed or `/nope` matched no route, and @aurelia/router went back to `/users/1`
- **THEN** the line still reads "/users/fail failed: User fail could not be loaded" or "/nope cancelled: no route matches"

#### Scenario: Target of a redirect fails [unit]
- **WHEN** a guard redirected `/invoices` to `orders` and `orders` failed
- **THEN** the line tells the failure of `/orders`

#### Scenario: Page load [unit]
- **WHEN** the address `/invoices` was opened and the page went to `/orders` before DevTools could listen, without a redirect route
- **THEN** the line reads "/invoices redirected to orders" and names nobody

#### Scenario: Redirect in Chrome [e2e]
- **WHEN** a guard redirects on both fixtures while Router is open on Routes
- **THEN** the line stands there without another click

### Requirement: The check follows the text
The check in the Navigate field SHALL run once typing rests. An answer to an older text, and one that comes after Go, SHALL be dropped. A line of the check SHALL stay until the next answer, so that the view below does not jump.

#### Scenario: Late answer [unit]
- **WHEN** the answer to `/us` comes after the one to `/users/2`
- **THEN** the line keeps the answer to `/users/2`

### Requirement: A guard is named only when it is sure
The sentence of a redirect SHALL name `canLoad` and its owner only when one owner alone can have redirected on the way to the route. On Aurelia 1 it SHALL name the `guard` of the event. Otherwise it SHALL say "by a guard". When a hook of Aurelia 2 returned false, no component SHALL be named.

#### Scenario: Two guards [unit]
- **WHEN** the route and its parent both have a `canLoad` of their own
- **THEN** the sentence says "by a guard"

#### Scenario: Hook the tree does not list [unit]
- **WHEN** the component registers a hook class with `canLoad`, sets `canLoad` on the instance, or has child routes
- **THEN** the sentence says "by a guard"

#### Scenario: Returned false [unit]
- **WHEN** a hook returned false
- **THEN** no component is named

#### Scenario: Aurelia 1 [e2e]
- **WHEN** the `canActivate` of `invoices` redirects to `orders`
- **THEN** the line reads "/invoices redirected to orders by canActivate of InvoiceList"

#### Scenario: Aurelia 1 without a sure guard [unit]
- **WHEN** the event of a redirect has no `guard`
- **THEN** the line says "by a guard"
