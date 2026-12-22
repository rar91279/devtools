## Why

The round 85 "Not observed" mark is noise on most components, and part of its advice is wrong. Review round 86 U1-U5 and the round 85 QA note:
- **U2**: getters such as `displayName` are marked with "make it @observable, or @watch it", advice a getter cannot follow. The view simply does not read them.
- **U3**: injected services (`ea`, `container`, `router`), `ref` targets (`noteEl`) and plain code fields such as `bigList` are marked. Nobody expects these to update the view.
- **U1**: on Aurelia 1 the advice says "@watch it", and Aurelia 1 has no `@watch`.
- **U4**: the guide says every dotted name is one "the view will not follow", but a dirty-checked getter does update the view.
- **U5**: a getter-only Computed row gives screen readers no mark description.

When most rows are marked, the mark stops meaning "you probably have a bug", which goes against the user's noise rule.

## What Changes

- Getter and setter rows (Computed, and Reactivity getter rows) never get the `none` mark. Dirty-checked stays.
- The `none` mark is left out when the value is a function, a DOM node or a class instance (its preview starts with a class name other than Object or Array), or when the name is an injected field from the DI section. ASK USER 1, default: left out.
- On Aurelia 1, the advice reads "Bind it directly or make it @observable (or use BindingEngine.propertyObserver)."
- A getter-only Computed row carries its mark title as the accessible description of its first focusable control.
- Guide: the heading becomes "Names with a dotted underline", and the text says which marks mean "does not follow" and which mean "follows by polling".

## Capabilities

### Modified Capabilities
- `component-inspector`: Not observed mark, and mark scope and description.
- `user-docs`: dotted underline wording.

## Impact

Code:
- `src/sidebar/format.ts` (`observeTitle`)
- `src/sidebar/components/property-list.ts|html`
- `src/sidebar/components/inspector-view.ts|html`

Docs: `docs/user-guide.md`, Antora `components.adoc`.

Plus unit specs. 0 hook bytes; everything is panel-side. QA: `computed.png`, `sources-pane.png`.
