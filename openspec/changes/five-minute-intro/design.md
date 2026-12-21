## Context

On HEAD `2f81fe22`. Screenshots available under `docs/antora/modules/ROOT/images/`: `components.png`, `elements-pane.png`, `date-editing.png`, `reactivity.png`, `timeline.png`, `overview.png`, `more-actions.png`. Words to use are the UI's own: Aurelia panel, Components, Find component, picker (Alt+P), Track updates (Alt+U), the inspector's Updates section ("Why the component re-rendered": `text ← value` and `3 → 4`), Timeline Record, "Caused by".

## Verify first

1. Walk the six steps on the Aurelia 2 fixture source (`e2e/fixtures/aurelia-app`, read only) and the UI source: every label, key and section name the page uses exists in `src/` with the same text (grep each). List them in the commit body.
2. Pick the screenshot for each step from the existing images; a step without a fitting image gets none, and the gap is listed for QA.

## Decisions

**D1 Six steps, one screen each.** Title "5-minute introduction". Steps: 1 Install (one sentence and a link to Install and open, no build commands repeated); 2 Open DevTools and the Aurelia panel (Overview shows the app); 3 Pick a component (Components, the picker or Alt+P, click an element in the page); 4 Edit a value (click a property value in the inspector, type, Enter; the page updates); 5 See why it updated (Alt+U turns on Track updates; the Updates section lists `target ← expression` and `old → new`); 6 Record what happens (Timeline, Record, click in the page, a row with "Caused by"). Then "Next": Components, Timeline, Profiler. Aurelia 1: one line that it works the same, link to Aurelia 1 support.

**D2 Same text twice.** The guide section `## 5-minute introduction` has the same steps as the Antora page (Markdown and AsciiDoc forms); the docs structure check from `docs-overhaul` covers its position (first in both).

**D3 README.** Near the top: "New here? Start with the [5-minute introduction](docs/user-guide.md#5-minute-introduction)." plus the Antora page path. The Features section shrinks to one line per surface and the tab names in panel order with a link to the guide. The release line names `2.0.0-rc.2` (the version in `package.json`). Everything below Features (Opting out, development, release) stays unless `docs-overhaul` D5 moved it.

## Not done

- New screenshots (QA's run, once).
- A video or animated walkthrough.
