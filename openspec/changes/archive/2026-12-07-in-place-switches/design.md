# Design

## Context

`PREF_TREE_HIDE` (`src/sidebar/preferences.ts`) holds `{ templateControllers, attributes, framework }`, set from Settings > Components tree and synced through `storage`. The tree shows "The selected component is hidden by a tree setting." (`role=status`) when the selection is hidden. Track updates is the update-highlight pref, toggled by Settings and Alt+U. Record origins is the `recordOrigins` pref, pushed with `setOriginCapture`. Store and Messaging show "Turn on Record where actions and messages come from in Settings …" with "Open Settings".

## Decisions

**D1 Components only.** A checkbox in the Components toolbar after the search field, label "Components only", title "Hide template controllers, custom attributes and framework elements". Checked when all three Hide flags are on. Checking sets all three on; unchecking sets all three off. It writes the same `au-devtools.tree.hide` object, so Settings and the other surface follow. With one or two flags on it is unchecked (no mixed state). Panel only, like the Settings group.

**D2 Expand all, Collapse all.** Text buttons "Expand all" (title "Expand every row of the tree") and "Collapse all" (title "Collapse every row below the app roots") after "Components only". They change the tree's expanded-ids map only (no host call), keep the selection and focus, and announce "All rows expanded" and "All rows collapsed". If the selected row ends up inside a collapsed parent, the selection moves to its app root row. In the narrow layout they wrap with the toolbar (`toolbar-wrap`).

**D3 Updates while off.** On Aurelia 2, with Track updates off, the inspector shows the "Updates" section (collapsed by default, as today) whose body is "Track updates is off." and a button "Turn on" (aria-label "Turn on Track updates"). Pressing it calls the same toggle as Alt+U, which announces "Track updates on" and stores the pref; the section then shows its normal rows and empty text. Aurelia 1: no section, as today.

**D4 Record origins in place.** While the setting is off and a Store action or Messaging message has no stack, the section shows "Where this action came from was not recorded." (Messaging: "Where this message came from was not recorded.") and a button "Record origins" (title "Record where actions and messages come from. Makes dispatch and publish slightly slower."). Pressing it turns the `recordOrigins` pref on through the existing path (`setOriginCapture(true)`) and replaces the text with "Recording origins from now on. Dispatch again to see where it came from." (Messaging: "… Publish again to see where it came from."). "Open Settings" is removed from both sections; Settings keeps the checkbox.

**D5 Show it.** The hidden-selection note gets a button "Show it" (aria-label "Show the selected component in the tree"). It clears only the Hide flag that hides the selected row (template controller, custom attribute or framework element), then focuses the selected row. The other flags stay.

## Copy

- "Components only" (title "Hide template controllers, custom attributes and framework elements")
- "Expand all" (title "Expand every row of the tree"), "Collapse all" (title "Collapse every row below the app roots"); announced "All rows expanded", "All rows collapsed"
- "Track updates is off." button "Turn on" (aria-label "Turn on Track updates")
- "Where this action came from was not recorded." / "Where this message came from was not recorded." button "Record origins" (title "Record where actions and messages come from. Makes dispatch and publish slightly slower.")
- "Recording origins from now on. Dispatch again to see where it came from." / "Recording origins from now on. Publish again to see where it came from."
- "Show it" (aria-label "Show the selected component in the tree")

## Risks

Expand all on a very large tree renders many rows; the tree is already virtualised (window of rows), so only the visible window is rendered.
