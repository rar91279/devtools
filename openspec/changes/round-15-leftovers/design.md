# Design

## Context

`PANEL_TABS` in `src/panel/panel-app.ts` holds the Timeline title; `tests/panel-app.spec.ts:119` pins it. The Timeline tab reads `au-devtools.timeline.layers` (`PREF_TIMELINE_LAYERS`, a JSON list of the layers that are on) in `activate()` and sets `layerOn[layer] = persisted.includes(layer)`, so a layer that did not exist when the list was saved reads as off. The inspector's "Turn on" button (`inspector-view.html`, `turnOnUpdates` bindable) is bound to `shell.toggleUpdateHighlight()` in `components-tab.html` and to `toggleUpdateHighlight()` in `sidebar-app.html`; `toggleUpdateHighlight()` applies `!this.updateHighlight`.

## Decisions

**D1 Title.** "Timeline: DOM events, event bus messages, navigations, errors and warnings over time (Alt+[ / Alt+] to switch tabs)". Update the pinned test and any guide or Antora page that quotes the old title.

**D2 Off-list.** New key `au-devtools.timeline.layers-off` (`PREF_TIMELINE_LAYERS_OFF`), a JSON list of the layers the user turned off; default `[]`. Reading: if the new key exists, `layerOn[layer] = !off.includes(layer)`. Otherwise, if the old key exists, the off-list is the layers the old list could have named (`events`, `event-bus`, `navigation`, `errors`) minus the old list; it is written to the new key and the old key removed. Writing (chip toggle, All) writes only the new key. A layer added in a later version is never in an off-list, so it starts on. The Aurelia 1 chip subset is unchanged.

**D3 Turn on.** `DevtoolsShell.turnOnUpdateHighlight()` applies `updateHighlight` = `true` through the same `applySetting` path as the toggle (announcement "Track updates on", stored pref, Retry on failure unchanged); both templates bind `turn-on-updates` to it. Alt+U keeps the toggle.

**D4 Archive.** Sync each round 15 change's delta specs into `openspec/specs` and move it to `openspec/changes/archive/` (`openspec archive <id> --yes`), in the order they were built: `round-14-leftovers` (if still open), `in-place-switches`, `store-leaf-editing`, `compare-profiles`, `aurelia-warnings`, `compat-checks`. Then this change's own specs. `openspec validate --all --strict` green.

## Risks

D2 drops the old key: a user who downgrades loses the layer choice once (all on). Acceptable; local preference only.
