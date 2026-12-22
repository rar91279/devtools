## Context

HEAD `9cb18d86`. Spec reactivity-section:76-77 puts every template binding that reads the property under "Goes to". The `reactivity.png` shot shows "parity property", dotted, then "Goes to counter-badge · parity fromView". `inspector-internals.css:300` sets `.binding-row.on-selection { background: var(--bg-selected) }`. `inspector-view.html:554` has the title only on the target span.

## Verify first

1. Confirm that each Goes to hop already carries `mode`, so the panel can regroup the hops without a hook change. If it does not, the hook adds `mode` (at most +40 bytes) or the item is cut to U11 alone.
2. Confirm what `observe` the `parity` row gets at HEAD (`none`, or `unread`), and from where.
3. Check `--accent` contrast for a 4 px edge (`--space-1`) in light and dark against the row background.

## Decisions

**B1** The panel moves hops with mode `fromView` from Goes to to the top of Comes from, as "<child> · <property>" with `fromView`. `twoWay` stays in Goes to: it goes both ways, and its mode word says so.

**B2** A row whose chain has only `fromView` hops gets the title "Written by the view (fromView); changing it in code updates nothing." with the same dotted mark, replacing the Not observed advice.

**B3** Template rows of the selected element: an accent edge, no fill; `aria-description` on `.binding-head`. The title stays.

The UX expert reviews in light and dark before the commit.
