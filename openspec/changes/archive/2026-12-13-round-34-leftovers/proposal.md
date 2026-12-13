## Why

The round 34 QA passed with four open points, none blocking. `plugins.png` shows the i18n panel with "Watch missing keys" but neither the missing keys table nor Close dialog, which the round 34 QA note asked for. The opt-in Aurelia 1 "Reload and profile" measurement step timed out waiting for "Record" in 3 of 6 runs (also in round 32), so the round's measurement is incomplete on Aurelia 1. Aurelia 1 Track updates read 3.3-3.6 ms against 2.9-3.3 ms, the closest number to a rise. And the `sources-pane` selection-cost baseline (its task 1.1) was never measured.

Roadmap feature id: `round-34-leftovers` (roadmap "Next: round 35", item 0, the only item). Dependencies: none.

## What Changes

- (a) Docs: the "plugins" screenshot starts Watch missing keys and opens a dialog first. `plugins.png` shows the i18n panel with the `forms.nameHint` row in the missing keys table; a new `plugins-dialogs.png` shows the Dialogs panel with the open dialog and Close dialog. Antora `plugins.adoc` shows both.
- (b) Fix: the Aurelia 1 Reload and profile measurement step passes every run. Reproduce, find the cause, fix test-first in the product or in the test, whichever holds the cause.
- (c) Measure: one interleaved A/B of the Aurelia 1 Track updates cost against `8c266079`; act only past the 15% bar in most pairs.
- (d) Measure: the panel's `?many=1000` selection cost before and after `sources-pane`, on both fixtures, recorded in `design.md`.

Aurelia 1: (b) and (c) are Aurelia 1 only; (a) and (d) run on the v2 fixture, and (d) also on v1.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
None planned: (a), (c) and (d) change e2e and docs only. If (b) or (c) needs a product fix that changes behaviour, its delta spec (`profiler-tab-ui` or `profiler-recording` for (b), `component-update-highlighting` for (c)) is added then, `skip_specs` is removed from `.openspec.yaml`, and the change is validated `--strict` again.

## Impact

`e2e/docs/screenshots.spec.ts`, `docs/antora/modules/ROOT/images/plugins.png` and `plugins-dialogs.png`, `docs/antora/modules/ROOT/pages/plugins.adoc`; `e2e/tests/hook-size.spec.ts` (`reloadAndProfile`, a repeat mode for (b)); possibly `src/panel/tabs/profiler-tab.ts` or the shell's detection path for (b); a `SELECT_MEASURE=1` measurement in `e2e/tests/tree-virtualisation-devtools.spec.ts` or a new `e2e/tests/selection-cost-devtools.spec.ts` for (d). No new dependency, permission, manifest change or pre-hook byte. No hook code unless (c) crosses its bar.
