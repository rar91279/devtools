# Design

## Context

Round 10 shipped six changes; its QA pass found the defects listed in the proposal. All are template, CSS or copy changes in the panel and pane; the hook is untouched (the Services hook field stays `instantiated`).

## Decisions

**D1 Aurelia 1 hides what never works.** The Components toolbar renders "Clear counts" only while the page runs Aurelia 2. Settings renders the "Track updates" row only on Aurelia 2. Alt+U on Aurelia 1 announces "Track updates needs Aurelia 2" (was "Not available for Aurelia 1"). Both reappear when an Aurelia 2 app is detected.

**D2 One look for source links.** Detail areas use two `text-btn` buttons, in this order: "Open in Sources" (`aria-label` "Open <thing> in Sources") and "Open in editor" (`aria-label` "Open <thing> in editor", title from the editor opener: "Open in <editor name>" or the reason it is unavailable). Places: Services detail (was two icon buttons), Router route detail and the fallback row (was an icon `row-action` and one text button), Profiler detail line, Timeline Event section and stack frames sites, inspector Errors. Disabled titles are shared: "This component is no longer on the page." and the editor opener's reason. The inspector header ("Elements", "Sources", "Editor") and stack frame buttons ("<file>:<line>", "Editor") keep the short words (glossary).

**D3 Services "created".** Option name "AuthService, singleton, app, created" / "AuthService, singleton, app, not created yet"; marker title "Created" / "Not created yet"; detail text "Not created yet. It is created the first time something resolves it." (was "Not instantiated yet. …"); announcement "AuthService created". The column header stays "Created" with "yes".

**D4 Timeline Event section.** The first two property rows are "Type" with the row's type word (Event, Message, Navigation, Error, and Lifecycle until `profiler-timeline-links` removes it) and, for Message rows, "Subscribers" with the count ("0" included). The raw `layer` field and the `listeners` field are not shown.

**D5 Words for icon controls.** The regex toggle shows "Regex" after `.*` (`aria-label` "Use regular expression" unchanged, `aria-pressed` unchanged). The refresh button shows "Refresh" after its icon (`aria-label` "Refresh <things>" unchanged). The Timeline's new-rows button reads "Show <n> new" (`aria-label` "Show <n> new events").

**D6 Toolbar words at every width.** Timeline and Profiler toolbars keep "Record"/"Stop" and "Clear" visible at every width; below 480 px the toolbar wraps onto a second line (`flex-wrap`) instead of hiding the words.

**D7 Row menu by keyboard.** On a focused property row, Tab reaches Copy and then "More actions"; Enter, Space or ArrowDown on "More actions", and Shift+F10 or the ContextMenu key anywhere on the focused row, open the menu with focus on its first item; ArrowUp/ArrowDown/Home/End move; Escape closes it and returns focus to "More actions"; Tab closes it and moves on.

**D8 Profiler Aurelia 1 notice.** Text "This page runs Aurelia 1. The Timeline shows its navigations, messages and errors." and a button "Show in Timeline".

## Copy (before -> after)

| Where | Before | After |
|---|---|---|
| Components toolbar, v1 | "Clear counts" (disabled) | nothing |
| Settings, v1 | "Track updates" (disabled) | nothing |
| Alt+U, v1 | "Not available for Aurelia 1" | "Track updates needs Aurelia 2" |
| Services detail | two icons | "Open in Sources", "Open in editor" |
| Router fallback row | icon | "Open in Sources" |
| Services option | "…, instantiated" / "…, not instantiated" | "…, created" / "…, not created yet" |
| Services detail | "Not instantiated yet. It is created the first time something resolves it." | "Not created yet. It is created the first time something resolves it." |
| Services announcement | "AuthService instantiated" | "AuthService created" |
| Timeline Event section | `layer: event-bus`, `listeners: 2` | "Type: Message", "Subscribers: 2" |
| Regex toggle | `.*` | `.*` Regex |
| Refresh | icon | icon Refresh |
| Timeline new rows | "3 new" | "Show 3 new" |
| Timeline, Profiler < 480 px | icon-only Record and Clear | "Record"/"Stop", "Clear", toolbar wraps |
| Profiler v1 notice | "… event bus messages and errors." + "Open Timeline" | "… messages and errors." + "Show in Timeline" |

## Aurelia 1 and 2

D1 and D8 are Aurelia 1 only; the rest applies to both.

## Risks

- e2e selectors on the Services and Router icon buttons and the "instantiated" names change; each test is updated in the same group.
- Wrapping toolbars change the Antora screenshots at 360 px; regenerate those of the touched tabs.
