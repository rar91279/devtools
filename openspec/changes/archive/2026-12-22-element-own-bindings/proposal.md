## Why

aurelia/devtools #18 (R3, the only open GitHub request that also covers Aurelia 1): when the Elements panel selects a plain element inside a component, the developer wants that element's own bindings. At HEAD the Elements pane shows the containing component with "Showing user-card, the component that contains div.card." (`elements-sidebar` "Containing component note"), and Internals › Template lists all of the component's bindings with no hint which ones target the selected element.

## What Changes

- The hook answers, on demand for the selected element, which template bindings target it: property, attribute (`class.x`, `style.x`), event and ref bindings whose target is the element, interpolation bindings whose text node is its child, and bindings to a custom attribute that sits on it. Each comes with its expression, target, kind and, when the binding is in the component's own Template list, that row's id.
- The containing-component note names them: "Showing user-card, the component that contains div.card. Its bindings: value.bind="name", click.trigger="save()"." (at most three, then "and N more"). No bindings: the note is as today.
- The Template section marks those rows (a left accent bar and the title "Binds div.card, the selected element") and lists them first. The panel inspector marks the same rows when its selection came from the Elements selection.

## Capabilities

### Modified Capabilities
- `elements-sidebar`: the note names the selected element's own bindings.
- `component-inspector`: Template rows that target the selected element are marked and come first.

## Impact

`src/hook/` (a `bindingsOn(node)` call next to `getTemplateSnapshot`, reusing `templateBindingIds`, `bindingTarget`, `classifyBinding`), `src/sidebar/sidebar-debug-host.ts` (selection eval), `src/shared/types.ts`, `src/sidebar/components/inspector-view.*`, unit specs, e2e on both fixtures, docs (Elements pane in the user guide, `elements-pane.adoc`). Hook about +450 bytes, run only on an Elements selection. Aurelia 1 and 2.
