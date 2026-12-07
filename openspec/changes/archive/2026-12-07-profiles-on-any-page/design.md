# Design

## Context

`panel-app.ts` shows tabs only while `isDetected && tabsShown`; otherwise `state-notice` renders the `not-found` ("No Aurelia app on this page yet") or `not-found-reload` ("No Aurelia application detected") copy with Reload page. The Profiler tab already loads files (`openLoad`, `parseProfileFile`, `MAX_PROFILE_BYTES`) and shows "Loaded from <file> (saved <when> from <url>)."; row actions that need the page use the title "Not available for a loaded profile". Contracts: architecture §4; no `types.ts` change, no hook call.

## Decisions

**D1 Button.** `state-notice` gets an optional `openProfile` action; the panel passes it for `not-found` and `not-found-reload`, the Elements pane never does. Text button "Open a saved profile" (title "Open a profile saved with the Profiler's Save") after Reload page.

**D2 File check.** The button opens a hidden file input with the same accept list, size limit, checks and messages as Load. An error shows under the button as `role=alert` with Load's text; nothing else changes.

**D3 File-only Profiler.** With a valid file the panel sets `fileOnly = true`: the notice hides, the tab bar lists only "Profiler", the Profiler shows the file with the loaded line and a toolbar of Load, Compare… and "Close profile" (title "Close the profile and go back"). Record, Reload and profile, Save and Clear are not rendered, because they can never work without an app (round 10 rule). Row actions keep today's loaded-profile title.

**D4 Close and detection.** "Close profile" clears the file and `fileOnly` and the notice returns. When an app is detected while `fileOnly`, the normal tabs appear, the Profiler stays selected with the file shown, and its toolbar is the normal one (Close returns to the recorded, empty profile as today).

## Copy

- "Open a saved profile" (title "Open a profile saved with the Profiler's Save")
- "Close profile" (title "Close the profile and go back")
- Errors and the loaded line: Load's existing texts

## Risks

The panel's tab logic gains a third state (detected, not detected, file only); the unit tests cover all three transitions.
