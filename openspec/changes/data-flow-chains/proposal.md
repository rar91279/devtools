## Why

The user still finds Reactivity confusing after round 10 (`architecture.md` §18.3: it answers "what reads what" instead of "where does this value come from, where does it go and what runs when it changes"; two words for one edge; counts without meaning; internal kind words; no change callbacks; nothing crosses the component boundary; a graph that needs the user guide to read).

User requirement (round 12, recorded as given): "Data flow chains." For a binding or bindable property of the selected component show
- (a) the binding itself;
- (b) its binding mode by Aurelia's own names: toView, fromView, twoWay, oneTime. "toView and fromView are well known and are to prefer." This overrides the round 10 plain-words rule for binding modes; a short tooltip or secondary text may add the direction (for example "parent → component"), but the mode name is the Aurelia name, used the same way everywhere binding modes appear;
- (c) which change listeners in the same component react to it: `xxxChanged` callbacks, `propertyChanged`, `@watch`, computed getters depending on it;
- (d) where the value is set from upstream: the parent property or expression feeding it, following the chain up through parents;
- (e) where the value propagates downstream: child components bound to it, and whether those have listeners too.
Each hop is clickable and selects that component and property. Aurelia 2 first; state what Aurelia 1 can show.

Roadmap feature id: `data-flow-chains` (roadmap "Next: round 12", item 5; architecture §18 R12-5).
Dependencies: none.

## What Changes

- The Reactivity section becomes one list of data flow chains, one per bindable and bound or observed property, with "Comes from", "Reacts here" and "Goes to".
- The Graph view, the List/Graph switch and the stored view setting are removed (ASK USER default).
- Binding modes read toView, fromView, twoWay, oneTime in the Template section, the Bindables section and the chains, with a direction tooltip; the hook's mode numbers are fixed (fromView 4, twoWay 6).
- Hook `getDataFlow(componentId)` replaces `getReactivity`.
- Fixtures gain a three-level chain with listeners.

Aurelia 1: modes, "Comes from", "Goes to", `xxxChanged` and `propertyChanged` callbacks, getters only through `@computedFrom`; the section shows "@watch and getter dependencies need Aurelia 2." under the list instead of today's "Not available for Aurelia 1."

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `reactivity-section`: REMOVED the tree, badges, open, graph and narrow requirements; ADDED "Data flow list", "Chain groups", "Comes from group", "Reacts here group", "Goes to group", "Hops select components", "Binding mode words in chains", "Data flow states", "Data flow refresh", "Data flow on Aurelia 1".
- `reactivity-inspection`: REMOVED "Reactivity snapshot per component", "Entries identify their target", "Reactivity call errors and unsupported components"; ADDED "Data flow snapshot", "Upstream and downstream hops", "Listeners in the component", "Binding modes from the runtime enum".
- `component-inspector`: REMOVED "Template binding targets"; ADDED "Template binding targets and modes", "Binding mode words in the inspector".

## Impact

`src/hook/reactivity.ts` (→ data flow), `src/hook/install.ts` (mode map, v1 modes), `src/shared/types.ts`, `src/sidebar/components/inspector-view.*`, `reactivity-graph-view.*` (deleted), `src/sidebar/main.ts`, `src/panel/main.ts`, `src/sidebar/sidebar-app.css`; fixtures `counter`, new `counter-badge` (v2 and v1); e2e `reactivity*.spec.ts`; specs, user guide Reactivity and Template rows, Antora pages, glossary already updated.
