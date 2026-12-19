## Context

Code read on HEAD `19004d66`.

- `profiler-waterfall.html:4-12`: `.wf-legend` (`role="toolbar"`, "Row types") holds `button.layer-chip.wf-chip.wf-${type}` with a `span.wf-swatch` and the word, then `span.wf-key` "Waiting" (`hasWaiting`) and "Reading the body" (`hasRead`), each with a swatch.
- `profiler-waterfall.css:155-179`: `.wf-chip` is inline-flex with a gap for the swatch; `.wf-swatch` is a 10 px box in `--wf-color`, dimmed on an unpressed chip; `.wf-key` has no border, only `margin-left: var(--space-2)`. So "no chip border on the keys" is already true at HEAD; only the divider is missing.
- `profiler-waterfall.css:123-129`: `.wf-<type>` sets `--wf-color`, and the chip carries that class, so the chip already knows its colour.
- `panel-app.css:287-304`: `.layer-chip` (1 px divider border, 2 px bottom), pressed: `--bg-active` fill and transparent border. `timeline-tab.css:75-80`: a pressed Timeline chip sets `border-bottom-color` to its layer colour. That underline is the look P3 picks.
- `profiler-waterfall.html:39`: the bar's `.wf-wait` segment has no title; `.wf-read` has `title="Reading the body"`.
- Containers: `.profiler-tab` and `.wf-scroll` are `container-type: inline-size`; `.wf-controls` sits outside `.wf-scroll`, so its container is `.profiler-tab` (the tab width). Below 480 px the Activities list stacks above the waterfall, so at 420 px the waterfall is the tab width.
- Forced colours (`profiler-waterfall.css:181-187`) style `.wf-swatch` for the keys; the chip loses its swatch, and in forced colours the pressed state shows through the system's button styling and `aria-pressed`.

## Verify first

1. Confirm `.wf-key` has no border at HEAD in light and dark (computed style), so P2's "no chip border" needs no change.
2. Confirm no unit or e2e spec reads `.wf-chip .wf-swatch` (grep `wf-swatch`, `wf-chip`), and which specs read `.wf-key` (`tests/profiler-tab.spec.ts:257` reads it absent).
3. Confirm `.wf-controls` resolves its container queries against `.profiler-tab` (an `@container (max-width: 419.98px)` rule placed in `profiler-waterfall.css` must hit the legend at 400 px tab width).

## Decisions

**D1 Divider.** The first `.wf-key` gets `border-left: 1px solid var(--divider)` and `padding-left: var(--space-2)` (`.wf-legend > .wf-key:first-of-type`: the keys are the only `span` children of the toolbar, the chips are buttons, so no wrapper is needed). Keys keep no border otherwise and keep their swatches (they explain the bar patterns).

**D2 Narrow.** `@container (max-width: 419.98px) { .wf-key { display: none; } }`. The `.wf-wait` segment gets `title="Waiting"`. No other narrow change.

**D3 One chip look.** Remove `span.wf-swatch` from the chip button and the `.wf-chip` gap and the unpressed-swatch rule. Add `.wf-chip[aria-pressed="true"] { border-bottom-color: var(--wf-color); }`. The chip's accessible name stays the type word.

**D4 Colour contrast.** The type colours already meet 4.5:1 against the background (profiler-tab-ui "Profiler wording and colours"); the 2 px underline needs 3:1 as a non-text mark, so no token change.

## Byte budget

0 hook bytes; panel CSS and template only.
