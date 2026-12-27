## Context
Seen in the pictures of the audit; forced colours keep their rules in one place (`ui-theme`).

## Verify first
- Which spots still exist after items 13 to 15; leave out what is solved and say so.
- Whether the frame in high contrast marks an editable value on hover; it may stay there.

## Decisions
- Shared rules are preferred to a rule for one spot.

## Risks
- Forced colours can only be checked in the browser; QA does it.

## Results
### Verify first
- All five spots were still there after items 13 to 15; none was left out.
- The frame of a value is a transparent border that forced colours draw. Under the mouse it marks an editable value, as in the normal colours, so it stays there. The `(…)` button keeps its frame: it is a button, not a value.

### Decisions made while building
- i18n: the 2 px come from the padding of a bar that can wrap (`.toolbar-wrap`), so the shared rule is `.toolbar-wrap > tab-bar`. Router and Messaging have a bar without that padding.
- The font of the Locale list: `select` takes the font of its surroundings in `base.css`, as `input` does. This also reaches the lists for Namespace, Store, Action, Publish on and the compared profile. Four own copies of the rule are gone.
- Memory: the section's own distance, second line and body padding are deleted, so it follows the shared section.
- Store: the colon is the one of the property rows. It is part of the path's text, so a screen reader and a copied selection have it.
- Taken along from the backlog, where 98/13 left it for this item: the forced colours of the Profiler's legend and of the band in the Waterfall now take effect.

### Left out
- Nothing.

### Bytes
hook.js 258,768, hook-plugins.js 19,918, hook-agents.js 29,941, prehook.js 3,714: unchanged by this item.

The unit tests were seen red first. They read computed values in happy-dom, which has no layout; distances and forced colours are for the e2e specs, which were not run.
