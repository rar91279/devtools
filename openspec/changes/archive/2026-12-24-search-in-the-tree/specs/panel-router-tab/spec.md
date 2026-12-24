## MODIFIED Requirements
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

### Requirement: Router counts in the status bar
The status bar SHALL show "N routes" on the Routes sub tab and "N navigations" on the History sub tab. The search row SHALL show the route matches ("N matches", then "k of N" after a step) while Find route has text. The status bar's Refresh SHALL show only on the Routes sub tab.

#### Scenario: Routes [unit]
- **WHEN** the Routes sub tab shows a tree of 6 routes
- **THEN** the status bar reads "6 routes" and holds "Refresh routes"; on History it holds no Refresh
