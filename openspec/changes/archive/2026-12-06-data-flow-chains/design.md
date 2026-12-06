# Design

## The question it answers

"Where does this value come from, what runs here when it changes, and where does it go?" One row per property; nothing else in the section.

## Layout (panel, `counter` selected)

```
▼ Reactivity                                                          3
  ▼ value   bindable · twoWay                                                 (title: "twoWay: parent ⇄ component")
      Comes from   app · counter          value.two-way="counter"
                   ↑ (app is the root)
      Reacts here  valueChanged()   @watch logValue()   get doubled
      Goes to      counter-badge · count  toView   reacts: countChanged()
  ▶ label   bindable · toView           Comes from app · "Main Counter"   Reacts here: none   Goes to: none
  ▶ note    property                    Reacts here: none                 Goes to: none
```

## Decisions

**D1 Rows.** One row per chain, order: bindables (definition order), then other own properties that a binding, watcher or getter of the component reads (alphabetical), then foreign paths (`counter.count`). Row text: "<property>" in code font, then "bindable" or "property", then the mode name when bound from the parent. Collapsed rows show a one-line summary: "Comes from <first hop>" (or "not bound"), "Reacts here: <n>" (or "none"), "Goes to: <n>" (or "none"). With 8 or fewer rows all start expanded, else collapsed; expansion survives refreshes (by property).

**D2 Groups in an expanded row.** Three labelled lines, always in this order, each omitted only when the row is not a bindable and has nothing for it:
- "Comes from": the hops upward, nearest first, one per line: "<component> · <source>" plus the binding as written (`value.two-way="counter"` reconstructed from target, command and expression) and the mode name. When the source is itself a bindable of that parent, the next line continues with that parent's own source, up to 8 hops, then "and <n> more". A literal bound with a command reads `app · 'Main Counter'`; an expression that is not a plain property path reads `app · user.first + ' ' + user.last` and stops. For a bindable without a binding: "not bound (default value or a plain attribute)" (implementation: Aurelia 2 compiles `label="Main Counter"` to a property instruction, not a binding, so a plain attribute value cannot be told apart from the default).
- "Reacts here": "valueChanged()", "propertyChanged()" (only if defined), "@watch <method>()" (one per watcher whose expression or function reads the property), "get <name>" (getters whose observed keys include the property). None: "none".
- "Goes to": one line per binding in the component's own template that reads the property: for a child custom element "<child> · <child property>" with its mode and "reacts: <callbacks>" (or "reacts: none"); for a DOM target "<element> · <attribute>" (for example `span · text`, `input · value`) with its mode.

**D3 Hops are buttons.** Every "<component> · <property>" is a link-styled button. Activating it selects that component in the tree (panel and pane) and expands and focuses that property's row in its Reactivity section ("Showing <property> of <component>" announced). DOM targets are plain text. Getter and callback names are buttons that run Open in Sources on that member (existing source lookup by function), `aria-label` "Open <name> in Sources".

**D4 Modes.** Names `oneTime`, `toView`, `fromView`, `twoWay`. Titles: "toView: parent → component", "fromView: component → parent", "twoWay: parent ⇄ component", "oneTime: set once from the parent". For DOM targets "component" is replaced by "element". Same names in the Template section mode column (listeners show "event", title "event → handler") and in the Bindables rows (new mode badge after the name when bound). The hook maps runtime numbers by the enum (`BindingMode.oneTime` 1, `toView` 2, `fromView` 4, `twoWay` 6; v1 `bindingMode.oneTime` 0, `toView` 1, `twoWay` 2, `fromView` 3; implementation: the planned v1 numbers had fromView and twoWay swapped, aurelia-binding defines twoWay 2 and fromView 3), never by a hand-written table that can drift.

**D5 Hook.** `getDataFlow(componentId)` (types in `architecture.md` §18.4): the component's own bindings and watchers; the parent controller's bindings whose `target` is this view model (the binding into us, its `targetProperty` the property, its `ast` the source); upward recursion when the source AST is an `AccessScope` of a bindable of the parent; downward: own bindings whose `ast` reads the property and whose `target` is a child custom element view model (`controller.children`), plus that child's callbacks. Listeners: `typeof vm[`${p}Changed`] === 'function'`, `propertyChanged`, `definition.watches` and the round 9 getter observer walk. Bounded by the budgets in §18.6.

**D6 States.** Loading: previous rows dimmed with the busy bar. Error: `state-notice` with Retry. No rows: "This component has no bound or observed properties." Stale: last rows, no refresh. Refresh: as today (property changes, 150 ms debounce); header title "As of the last change".

**D7 Removed.** `reactivity-graph-view` element, the List/Graph switch, `au-devtools.reactivity.view` (ignored when stored), "Reads"/"Used by" groups, count badges and their narrow form, kind words in this section.

**D8 Narrow (pane < 320 px).** Group labels move above their hops; hops wrap; no horizontal scroll.

**D9 Aurelia 1.** `getDataFlow` on v1: binding into the component from the parent view's bindings (`binding.target === viewModel`), modes from `binding.mode`, upstream on `AccessScope`, downstream to child view models, `<p>Changed` and `propertyChanged`; getters only when `@computedFrom` declares the property. Under the list: "@watch and getter dependencies need Aurelia 2." (no `@watch` in v1).

## Fixtures

v2: `app.html` `<counter value.two-way="counter" label="Main Counter">`; `counter` gains `valueChanged()`, `get doubled()` used in its template, `@watch('value') logValue()` and `<counter-badge count.bind="value">`; new `counter-badge` with `@bindable count` and `countChanged()`. v1: the same chain with `valueChanged()`, `@computedFrom('value') get doubled()` and `counter-badge`.

## Copy

"bindable", "property", "Comes from", "Reacts here", "Goes to", "none", "not bound (default value or a plain attribute)", "and <n> more", "reacts: <names>", "reacts: none", "Showing <property> of <component>", "Open <name> in Sources", "This component has no bound or observed properties.", "As of the last change", "@watch and getter dependencies need Aurelia 2.", mode titles of D4.
