# Design

## Context

- `tab-bar` renders eight tabs always; below 400 px a dropdown with the active tab label replaces them (`devtools-panel` "Narrow tab overflow"). Between 400 and about 650 px tabs are clipped.
- The panel toolbar has Pick, a "Highlight on hover" toggle (dashed square) and a Settings button whose icon reads as a sun. The pane toolbar has Pick, Find component, a "Follow Elements selection" toggle (chain link) and Settings.
- Settings: `h2` heading focused with a visible ring on open; fieldsets General, Components tree, Timeline (buffer size only), Editor; then the shortcut tables (about 35 rows under 20 captions); About line.

## Decisions

**D1 Tab list per page.** `availableTabs` = Components, Timeline, Profiler (only when the version is 2 or unknown), Router, Services, Store, Messaging, Plugins (only while `pluginPanels.length > 0`). A remembered or requested tab that is not available falls back to Components. When the last plugin panel goes while Plugins is active, Components is selected and "Plugins tab closed: no plugin panels on this page" is announced.

**D2 One overflow.** `tab-bar` measures with one ResizeObserver; tabs that do not fit, from the end, go into a "»" button (`aria-label` and title "More tabs", `aria-haspopup="menu"`) whose menu lists them as `menuitemradio`. The active tab is never in the menu: if it would be, it takes the last visible slot. The below-400 px dropdown is removed; the "»" covers every width. Keyboard: Arrow keys move over the visible tabs, then onto "»"; Alt+[ / Alt+] cycle all available tabs, as today.

**D3 Toolbars.** Panel: Pick, Settings. Pane: Pick, Find component, Settings. The Settings icon is the DevTools gear (same path as DevTools' own Settings button). Alt+H keeps toggling Highlight on hover and announces it, as today.

**D4 Not-following strip.** While "Follow Elements selection" is off, the pane shows under its toolbar "Not following the Elements selection." with a button "Follow again" that turns the setting on and announces "Following the Elements selection".

**D5 Settings page.**
- Opening focuses the heading with `outline: none` (it is `tabindex="-1"`, not a control), so it no longer looks like a button.
- General gets, in the panel, "Keep the last [500] Timeline events" (the existing buffer field, same limits, label text around the number field); the "Timeline" fieldset goes. "Change limit" (Timeline, item 3) and the existing field link focus it.
- Editor: the placeholder line shows only for Custom URL; the JetBrains sentence stays for JetBrains IDEs; the Link handling sentence is removed and lives in the user guide.
- The shortcut tables leave the page. Settings ends with a link button "Keyboard shortcuts" before the About line; it opens a "Keyboard shortcuts" view (heading `h2`, "Back to Settings", the same tables from `shortcuts.ts`). `?` opens that view directly; its Back then returns to the tab, as Settings' Back does today.
- At 200 px: labels and hints wrap, inputs shrink to the width, no horizontal scroll, the gear stays visible.

## Copy (before -> after)

| Where | Before | After |
|---|---|---|
| Tab bar at 554 px | "… Store Messagin" (clipped), Plugins unreachable | visible tabs + "»" (title "More tabs") |
| Tab bar on Aurelia 1 | "Profiler needs Aurelia 2" tab | no Profiler tab |
| Plugins tab without plugins | "No plugin panels on this page" + code sample | no Plugins tab |
| Panel toolbar | arrow, dashed square, sun-like icon | arrow (Pick), gear (Settings) |
| Pane toolbar | arrow, search, chain link, sun-like icon | arrow, search, gear |
| Pane while not following | chain link unpressed | "Not following the Elements selection." + "Follow again" |
| Settings timeline group | legend "Timeline", "Timeline buffer size [500]" | in General: "Keep the last [500] Timeline events" |
| Settings Editor hint (JetBrains, VS Code, Zed) | "Placeholders: {path}, {relativePath}, {line}, {column}" | nothing (JetBrains keeps the "Allow unsigned requests" sentence) |
| Settings Editor | "To open links from the Console … Link handling." | nothing (user guide) |
| Settings shortcuts | about 35 rows on the Settings page | link "Keyboard shortcuts" -> own view |

## Aurelia 1 and 2

D1 hides Profiler on Aurelia 1 only. The rest is framework-independent.

## Risks

- e2e and unit selectors on the removed toggles, the dropdown and the Plugins empty state: updated here.
- Users who used the toolbar toggles: Settings and Alt+H keep them; the pane strip makes the off state visible.
- ResizeObserver loops: measure in the callback, apply in the next animation frame; no measuring in getters.

## Out of scope

Hiding Store or Router tabs, new settings, a theme setting.
