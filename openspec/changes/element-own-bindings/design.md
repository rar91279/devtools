## Context

Read on HEAD `388bff47`. Bytes: `build/hook.js` 254,360 of 260,000, `hook-plugins.js` 16,707, pre-hook 3,714.

At HEAD:
- The Elements pane's selection eval (`sidebar-debug-host.ts:757`) finds the containing component for `$0` and builds `selectedTagName` for the note.
- `template-snapshot.ts:46` `extractTemplateBindings` lists `controller.bindings` (v2) or `controller.view.bindings` (v1), with ids from `templateBindingIds` (`reactivity.ts:14`, `binding-<n>` in list order), target text from `bindingTarget`, kind from `classifyBinding`.
- v2 binding targets: `PropertyBinding.target` (element or component view-model), `AttributeBinding.target` (element, `targetAttribute`), `ListenerBinding.target` (element), `ContentBinding.target` / `InterpolationPartBinding` (text node or attribute owner), `RefBinding.target`. v1: `Binding.target`, `Listener.target`, `InterpolationBinding.target`, `NameExpression` refs.

## Verify first

1. Bindings inside an `if` or `repeat` view of the component: are they in `controller.bindings` (v2) or the synthetic view's controller? On v1, are they in `controller.view.bindings`? If not in the component's list, they cannot get a Template row id; they are still named in the note (D2) and found by walking the views the reactivity module already walks (`viewsOf`, `renderedViews`), capped like it (200 views).
2. v2 interpolation inside an attribute (`class="a ${b}"`): its target is the element (`InterpolationBinding.target` with `targetProperty`); a text interpolation's target is a text node whose `parentNode` is the element. Both count.
3. A custom attribute on the element (`highlight.bind="x"`): the binding's target is the attribute's view-model; its controller `host` is the element. It counts, with target `highlight · <property>`.
4. The ids from `templateBindingIds` match the Template rows the pane shows (same list, same order).

## Decisions

**D1 Hook.** `bindingsOn(node)` returns `{ componentId, bindings: Array<{ id?: string; type; expression; target }> }` for the nearest component (as the selection eval finds it), or `null` for a host element or a node outside any component. It walks the component's own bindings, then its rendered template-controller views (cap 200), and keeps those whose target is the node, whose text-node target's parent is the node, or whose target is a custom attribute controller hosted on the node. No observer, no evaluation: expression text comes from the existing unparse.

**D2 Note.** The selection eval adds the result; the note gains " Its bindings: <b1>, <b2>, <b3>." with the bindings as written (`value.bind="name"`, `click.trigger="save()"`, `${email}` for text) in code font, then "and N more" past three. No bindings: no sentence.

**D3 Template rows.** Rows whose id is in the result get class `on-selection` (a left `--accent` bar, the title "Binds <label>, the selected element") and sort first, keeping their relative order. In the panel the same holds when the inspector's selection came from the Elements selection (the shell already knows the source of a selection; verify the flag's name).

**D4 Refresh.** The result is part of the selection read, so it refreshes when `$0` changes and on the pane's existing refresh; no polling of its own.

## Noise pass (UX expert)

Elements pane: one sentence added to an existing line, only when there are bindings. Template section: a mark and an order change, no new column, count or button. Panel inspector: the same marks only after an Elements selection.

## Not done

- Bindings made by a parent component onto the element through `replaceable` or slots: the owner is the parent; they show under the parent when it is selected.
- Template controllers on the element (`if.bind` on the div): the element is a view of the controller; they are listed under Template controllers as today.
