## Context
The columns are resizable and their widths are stored. The class `extra-failed` exists on the outcome line; the audit found rules of this tab that never take effect, so the red of the row may be lost to a later rule.

## Verify first
- Why failed rows are not red: find the rule that wins.
- Where else a navigation path is shown (Timeline title, Overview, status bar, agents) and whether each uses the same function.
- A hash router and a base path.

## Decisions
- Newest row first; when the row before it was redirected to it, that row is selected. After that the selection follows the user, never a new navigation.
- Route patterns in the Routes tree stay as configured, `users/:id`.
- A stored column width of a user wins.
- The Hooks section still says "Hooks are known after the route loads." for a lazy route.

## Risks
- Matching a row to a route uses the path without the slash; keep the raw value beside the shown one.

## Results
**Verify first**
- **Why failed rows were not red:** `.extra-error` set the colour, but `.history-extra` stands later in the same file with the same weight and sets the muted colour. The row now has the class `failed`, which colours the path and Details. `.extra-error` stays for the first line of the detail, where it worked.
- **Where else a path is shown:** Timeline titles, the Performance track, the Profiler, Problems and the agents' Timeline rows had the slash already, from `rootedPath` or a copy of it in the hook. The current path in the Router and the Overview tile put a slash in front by hand. All use `src/shared/route-path.ts` now. The status bar shows no path.
- **Hash router and base path:** the router gives the route's path without them, so rows read `/users/2`. Only the page load row has the address, for example `/#/users/2`; it is left as it is, because it says what was loaded.

**Built**
- **Width of Path:** rows are separate boxes, so a width by content would differ per row. The list gives all of them the length of the longest path, at most half of the row. A width set for Details, or Details hidden, gives Path the rest, as before.
- **Opening is the moment:** the row is selected when History is opened with rows and none is selected. A first navigation into an open, empty History selects nothing, and neither does *Clear history* or the current path button.
- **Routes stays as it was:** selecting a row also selects a route, which stops Routes from following the open page. A row that nobody chose must not do that, so going back to Routes restores its selection.
- **After a failure** the router goes back to the old route on Aurelia 2, in a row of its own, and that newest row is selected, as the requirement says. The failed row below it is red.
- **Aurelia 1** ends a guard's redirect in one row, "/orders … redirected from /invoices", so the newest row is the right one there.
- **Words:** "redirected to about by a guard" keeps the path without a slash, because the words of Details were to stay.

**Bytes:** hook.js 258,752 (-16), hook-plugins.js 19,806, hook-agents.js 29,941, prehook.js 3,714.

Left out: nothing.
