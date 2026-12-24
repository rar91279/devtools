## Why
Errors, failed navigations, unregistered elements and mixed package versions are known without a recording, but they stand in four places. The user gave the error panel of the Svelte DevTools as a reference. Feature: problems list, round 94 item 12. Depends on: `search-row-one-behaviour`.

## What Changes
- A tab "Problems", last in the bar, that appears with the first problem.
- One list with message, component, source line and time, repeated ones merged; a filter All, Errors, Warnings with counts; a detail with message, causes, stack, Sources and Editor.
- The unregistered elements move from the Overview's "This page" list to this tab.

Aurelia 1 and 2. Mixed versions exist on Aurelia 2 only, because Aurelia 1 versions each package on its own.

## Capabilities
### New Capabilities
- `problems-tab`.
### Modified Capabilities
- `devtools-panel`, `overview-tab`.

## Impact
New `src/panel/tabs/problems-tab.*`, one shared error detail taken out of `timeline-tab.html`, `panel-app.ts`, `devtools-shell.ts`. 0 hook bytes.
