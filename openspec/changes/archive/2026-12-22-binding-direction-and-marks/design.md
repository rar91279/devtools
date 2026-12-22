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

## As built

- **Verify 1:** every `DataFlowHop` already carries `mode` (the hook sets it on every downstream hop), so the regrouping is panel-side only: 0 hook bytes.
- **Verify 2:** at HEAD `counter.parity` has no subscribed observer (a `fromView` binding observes its target, not the source), so its row was `none` and got the Not observed advice.
- **Verify 3:** worked out from the tokens, not seen in a window: `--accent` against `--bg` is 5.6:1 in light (#b6307f on #ffffff) and 6.1:1 in dark (#e77bb6 on #202124), above the 3:1 for a non-text mark. `--space-1` is 2px, so the edge is 2px inside the 2px kind stripe; a listener row (accent stripe) then shows a 4px accent edge.
- **B1:** only `fromView` hops at depth 0 that are not controller hops move to Comes from. A `fromView` hop inside a template controller view stays under Goes to: its controller hop gives the context, and the panel cannot tell whether the controller itself reads the value. A non-bindable row with a moved hop shows Comes from and its summary starts "Comes from <child> · <property>".
- **B2:** `observeTitle` takes a `fromView` flag; the title replaces only the `none` advice. The Properties and Bindables lists get `fromViewFields` from the loaded Reactivity snapshot, so before Reactivity has loaded they still read Not observed (as the injected fields wait for Dependencies).
- **B3:** `.binding-row.on-selection` uses `box-shadow: inset var(--space-1) 0 0 var(--accent)`; `.binding-head` gets `aria-description` with the same text as the target's title.
- **e2e:** `reactivity-devtools` checks counter's `parity` on the Aurelia 2 fixture; the Aurelia 1 fixture has no `fromView` binding, and adding one would change counts many Aurelia 1 specs read, so Aurelia 1 is covered by the shared panel code only. `detection-states-devtools` checks the description, the inset edge and the transparent background.
- **UX review:** still open for QA (light and dark, in a visible window).
