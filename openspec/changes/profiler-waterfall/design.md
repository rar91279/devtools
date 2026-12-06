# Design

## Context

Today: Record/Stop and Clear, a frame strip (`role=listbox` "Frames"), the Flame graph (SVG `role=list`) or Ranked (`role=listbox` "Ranked components", columns Component, Time, Waiting), a detail line with Select in Components, Open in Sources and Open in editor. Items 1-2 deliver `ProfileSnapshotV3`; the panel reads it through an adapter that this item deletes.

## Layout

```
[● Record] [⊘ Clear]   View: [Waterfall] [Ranked]                        Recording… 3 s, 2 activities
Activities                      | 0 ms      100       200       300       400
Navigation to /users/1, 412 ms  | ▼ Navigation to /users/1          ████████████████████████████
click → addUser(), 9 ms         |   ▼ user-detail activate           ██░░░░░░░░░░░░░░░░░░░░██
Other requests (3)              |       loading()                     █░░░░░░░░░░░░░░░░░░░
                                |         GET /users/1.json            ▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒
                                |       template compiled               █
                                |       binding()                                         █
Legend: ✓ Navigation ✓ Components ✓ Hooks ✓ Router hooks ✓ Requests ✓ Templates ✓ Updates   ▨ Waiting
[Zoom in] [Zoom out] [Fit]
user-detail · loading() · 212 ms · own 4.1 ms · waiting 208 ms · started 1 request   [Select in Components] [Open in Sources] [Open in editor]
```

## Decisions

**D1 Toolbar.** Record/Stop and Clear as today (words at every width, ITEM 0). The view switch "Waterfall" / "Ranked" (`aria-pressed`) shows only with a profile. Live region while recording: "Recording… <s> s, <n> activities" (singular "1 activity"), at most once per second.

**D2 Activities list.** `role=listbox` "Activities", one option per activity in time order, text "<trigger text>" and "<ms> ms", accessible name "<trigger text>, <ms> ms" plus ", cut at 30 s" when `cut`. "Other requests (<n>)" is the last option when `otherRequests` is not empty. After Stop the longest activity is selected and its first row is selected in the waterfall. Up/Down, Home, End move.

**D3 Waterfall tree.** `role=tree` "Waterfall", one `treeitem` per span in start order, nested by `parent` (`aria-level`, `aria-expanded` for rows with children, all expanded at first). Each row: a name column (indent per level) and a bar on a shared time axis with a ruler (0 ms at the activity start, ticks at round values). Own time is a solid bar in the type colour; waiting is the existing hatch pattern over the same colour, so it reads without colour. Row names: navigation "Navigation to <path>", activation "<name> activate" / "<name> deactivate", hook and router hook "<hook>()", compile "template compiled", render "rendered", request "<METHOD> <path>", update "<name> updates (<k>)". Accessible name: "<row name>, <ms> ms" plus ", waiting <ms> ms" when there was waiting. Keys: Up/Down move, Right expands or goes to the first child, Left collapses or goes to the parent, Home/End, Enter or click selects (the detail follows the selection). One tab stop.

**D4 Types and colours.** Seven types, each a token in `tokens.css` for `:root` and `:root.dark`, following DevTools' Performance colours with the Aurelia magenta for Aurelia's own work: Navigation `--wf-navigation` (teal), Components `--wf-component` (magenta), Hooks `--wf-hook` (light magenta), Router hooks `--wf-router` (light teal), Requests `--wf-request` (DevTools Loading blue), Templates `--wf-template` (DevTools Rendering purple), Updates `--wf-update` (DevTools Scripting yellow). Contrast of bar edge against the background at least 3:1 in both themes.

**D5 Legend.** Under the waterfall, always visible: a `toolbar` "Row types" of `aria-pressed` buttons with a colour swatch and the word ("Navigation", "Components", "Hooks", "Router hooks", "Requests", "Templates", "Updates"), on by default, "✓" before the word while on (as the Timeline chips); turning one off hides those rows (children move up to the nearest shown ancestor). Then a non-interactive key "▨ Waiting". State is not persisted.

**D6 Zoom.** Buttons "Zoom in", "Zoom out", "Fit" under the legend; keys `+`, `-`, `0` while focus is in the waterfall. Zoom is ×2 / ÷2 around the selected row's start, at most 64×; Fit shows the whole activity. The selected row stays in view. The waterfall scrolls horizontally inside its own region when zoomed; the tab never scrolls horizontally.

**D7 Row cap.** At most 1,000 rows are drawn; after them a row button "Show 500 more" draws the next 500.

**D8 Detail line per kind** (parts with 0 are left out; ms with one decimal under 10, none above):
- hook / router hook: "<name> · <hook>() · <ms> ms · own <ms> ms · waiting <ms> ms · started <n> request(s)"; buttons "Select in Components", "Open in Sources" (opens the hook function), "Open in editor".
- activation: "<name> · activate · <ms> ms · own <ms> ms · Aurelia <ms> ms · waiting <ms> ms · parent <parent>", where Aurelia time is own time minus its hooks', compile and render spans; same buttons (component class).
- request: "GET /users/1.json · 200 · 180 ms · started in user-detail loading()"; or "· probably started by user-detail loading() (it was waiting at the time)"; or "· not started by a component hook"; "failed" instead of the status for a network error; "· time until the response headers arrived" when `endsAt` is `headers`. Second line: the full URL. Third line: "connect 12 ms · waiting for server 150 ms · download 3 ms", or "The server hides timing details (no Timing-Allow-Origin header).". Button "Copy URL" (announces "URL copied").
- navigation: "Navigation to /users/1 · 412 ms · ended" (or "cancelled", "failed: <error>").
- compile: "user-detail template compiled · 3.2 ms · first use only".
- render: "user-detail rendered · 1.1 ms".
- update: "<name> · <k> binding updates · <ms> ms"; button "Select in Components".

**D9 Ranked.** Sums the selected activity per component: `role=listbox` "Ranked components" under the header row "Component", "Own time", "Waiting", "Requests"; sorted by own time plus update time; option name "<name>, own <ms> ms, waiting <ms> ms, <n> requests" (zero parts as "–" in cells and left out of the name). Detail as the activation line. Keys as today.

**D10 States.** Before recording: "Press Record, use the app, then press Stop to see where the time went."; empty: "Nothing was recorded. Use the app while recording."; cap: "Recording stopped at the limit of 500 activities." or "Recording stopped at the limit of 20,000 spans."; hook error with Retry as today; Aurelia 1 as in ITEM 0.

**D11 Narrow layout.** Below 480 px tab width (container query) the Activities list stacks above the waterfall with a height of at most 30%; the name column shrinks to 40% and cuts with an ellipsis (full name in the title); the legend wraps.

## Copy

| Where | Before | After |
|---|---|---|
| Empty text | "Press Record, use the app, then press Stop to see which components take time." | "Press Record, use the app, then press Stop to see where the time went." |
| Status | "Recording… 3 s, 12 frames" | "Recording… 3 s, 2 activities" |
| List | "Frames", "Frame 2: 9.0 ms, 3 components" | "Activities", "Navigation to /users/1, 412 ms" |
| View switch | "Flame graph" / "Ranked" | "Waterfall" / "Ranked" |
| Ranked header | "Component", "Time", "Waiting" | "Component", "Own time", "Waiting", "Requests" |
| Empty recording | "No component activity was recorded." | "Nothing was recorded. Use the app while recording." |
| Cap | "… 500 frames." | "… 500 activities." |
| Detail | "counter · activate · wall time 4.0 ms · self 2.0 ms" | "counter · activate · 4.0 ms · own 2.0 ms · Aurelia 1.2 ms" |

## Aurelia 1 and 2

Aurelia 2 only; the tab is not listed on Aurelia 1.

## Risks

- Large activities: the row cap and one SVG per visible slice keep rendering bounded; unit test with 5,000 spans.
- Colours: hatch plus words carry meaning without colour; legend words are toggles, not swatches only.

## Implementation notes

- Own time: a row's time before it started waiting minus its child rows, requests left out (a request runs while its hook waits). An activation's own time leaves out only child activations, so it keeps its hooks, compile and render; Aurelia time leaves out every child row. Ranked sums Aurelia time per component, so nested rows are not counted twice; a compile row (no component id) joins the component of the same name. Ranked waiting is the union of the component's waiting intervals.
- "started <n> request(s)" counts requests whose `by.spanId` is the hook, "in" and "probably".
- Ranked detail is the component's first activation line; a component without one (only hooks or updates) gets "<name> · own … · waiting … · <n> requests".
- Zoom out and Fit are disabled at the whole activity, Zoom in at 64×.
- Screenshots: `profiler.png`, `profiler-dark.png` and `profiler-narrow.png` (360 px). No 554 px shot: the waterfall has no layout step between 480 px and full width.
