## ADDED Requirements

### Requirement: Route search
While the Routes sub tab is shown, a search row SHALL sit under the sub tabs. It SHALL hold a search box (`aria-label` "Find route", placeholder "Find route..."), a match count, previous and next buttons and the Full path toggle. Typing SHALL filter the tree in place, case-insensitively, with a 150 ms debounce. Matching SHALL cover the shown path text, the component name and the badge words. Ancestors of matches SHALL stay visible.

#### Scenario: Filter by text
- **WHEN** the user types `user` in "Find route" on `/users/1` (bridged panel e2e)
- **THEN** the treeitem `users/:id` is visible, `about` is not, and the count shows the number of matches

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

### Requirement: Full path toggle
The search row SHALL offer a "Full path" toggle button with `aria-pressed`, off by default. When it is on, each row label SHALL be the joined configured path of its ancestors and itself. The root SHALL stay `(root)` and an empty child path SHALL show the parent path plus `(default)`. The setting SHALL be saved per viewer in `localStorage`, and a storage failure SHALL fall back to off without an error. Toggling SHALL keep the selection.

#### Scenario: Toggle and persist
- **WHEN** the user presses "Full path" and then reloads the panel (bridged panel e2e)
- **THEN** the button has `aria-pressed="true"` before and after the reload, and a nested route's treeitem text is its joined path

#### Scenario: Storage unavailable
- **WHEN** `localStorage` throws on read and write (unit test)
- **THEN** the toggle starts off, still toggles in memory, and no error is shown

### Requirement: Route row badges
A tree row SHALL show a `lazy` badge for a lazy route, before the component badge. A lazy route that has not loaded SHALL show the component badge `(not loaded)`. A redirect route SHALL show the badge `→ <redirectTo>` with the accessible word `redirects to <redirectTo>`. The markers SHALL be text and part of the treeitem's accessible name.

#### Scenario: Lazy route before and after loading
- **WHEN** the fixture is on `/users/1`, and then navigates to `/reports` (bridged panel e2e)
- **THEN** before, the `reports` treeitem's accessible name contains `lazy` and `not loaded`; after, it contains `lazy` and `report-page`

#### Scenario: Redirect row
- **WHEN** the Routes tree is shown on the fixture
- **THEN** the `old-users` treeitem's accessible name contains `redirects to users/1`

### Requirement: Single click only selects a route
A single click on a route row SHALL only select it. A double click SHALL keep its existing job of prefilling the Navigate input. Neither SHALL navigate the page or open Sources.

#### Scenario: Click does not navigate
- **WHEN** the user clicks the `about` treeitem once while the page is on `/users/1` (bridged panel e2e)
- **THEN** `about` is selected, the page URL is still `/users/1`, and no source-navigation call was made

### Requirement: Config section
The route detail SHALL show a read-only, copyable Config section after the Route section. It SHALL always list `viewport`, `transitionPlan`, `caseSensitive` and `nav`, and SHALL list `id`, `redirectTo` and `fallback` only when the snapshot carries them. For a redirect route, the Route section SHALL omit the `component` row.

#### Scenario: Config of users/:id
- **WHEN** the user selects `users/:id` (bridged panel e2e)
- **THEN** the region "Config" contains `viewport` and `"default"`, `transitionPlan`, `caseSensitive` and `nav`, and no `redirectTo` row

#### Scenario: Config of a redirect
- **WHEN** the user selects `old-users`
- **THEN** the region "Config" contains `redirectTo` with `users/1`, and the region "Route" has no `component` row

### Requirement: Hooks section
The route detail SHALL show a Hooks section after Config, with a count in its header. Each implemented hook SHALL be a row with the hook name, its owner (`<ClassName> (lifecycle)` for lifecycle hooks) and an Open in Sources button. With no hooks it SHALL show "None". For a lazy route that has not loaded it SHALL show "Hooks are known after the route loads.", and for a redirect route "Redirect routes have no component".

#### Scenario: Hooks of users/:id
- **WHEN** the user selects `users/:id` (bridged panel e2e)
- **THEN** the region "Hooks" contains a `canLoad` row with owner `user-detail` and a row whose owner ends in `(lifecycle)`

#### Scenario: Lazy not loaded
- **WHEN** the user selects `reports` before visiting it
- **THEN** the region "Route" shows `(lazy, not loaded)` and the region "Hooks" shows "Hooks are known after the route loads."

#### Scenario: No hooks
- **WHEN** the selected node has `hooks: []` (unit test with a fake host)
- **THEN** the Hooks section is rendered with count `0` and the body "None"

### Requirement: Open route source in Sources
The detail toolbar SHALL offer Open in Sources for the route component (`aria-label` "Open <component> in Sources", `aria-keyshortcuts` "Alt+O"). Each hook row and a function fallback row SHALL offer one too (`aria-label` "Open <hook> of <owner> in Sources"). Activating it SHALL evaluate `inspect()` on what `getRouteSource` returns, passing only the route id and target as JSON. For a lazy route not loaded yet or a redirect, it SHALL be `aria-disabled` with the reason as `title`.

#### Scenario: Eval string
- **WHEN** `openRouteSource('/users/:id', 0)` is called on the host (unit test)
- **THEN** the evaluated string calls `inspect(` on the hook's `getRouteSource` with the JSON-encoded route id and `0`, and contains no other page-derived text

#### Scenario: Sources opens in real DevTools
- **WHEN** a route is selected in the Router tab of the real DevTools panel and the user activates Open in Sources (real DevTools over CDP, `store-devtools.spec.ts` pattern)
- **THEN** the DevTools Sources panel becomes the selected panel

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
While the Router tab is the visible tab, and with focus anywhere in the panel document, Ctrl/Cmd+F SHALL switch to the Routes sub tab and focus and select the search box, and Alt+O SHALL open the selected route's component in Sources. The listeners SHALL be on `window` and SHALL do nothing while the Router tab panel is hidden. Alt+C and Shift+Enter in the tree keep their meaning. The tab SHALL NOT bind Alt+F, Ctrl+Shift+F, F3 or Ctrl+G.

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
Below 720 px tab width, the "Full path" toggle SHALL become icon-only and keep its accessible name. Below 400 px, the count SHALL drop the total (with the total in `title`), and the `lazy` badge SHALL stay visible while the component badge is hidden. The search box, previous and next SHALL stay visible at every width, and the tab SHALL NOT scroll horizontally.

#### Scenario: 380 px wide panel
- **WHEN** the panel viewport is 380 px wide on the Routes sub tab (bridged panel e2e)
- **THEN** `scrollWidth <= clientWidth` holds for the tab root, "Find route", "Previous match" and "Next match" are visible, and the `reports` row's `lazy` badge is visible
