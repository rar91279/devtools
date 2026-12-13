# UX spec: Reactivity section (`reactivity-graph`, step 1: the list)

Owner: UI/UX. Status: input for the `reactivity-graph` OpenSpec change (analysis A5, roadmap "Next" #6). Binding together with `../design-constraints.md` (DC) and `overlay-highlight-and-reveal.md` (OVL). Where this file is silent, DC wins.
Angular equivalent: the signal graph in the component details. Data source and its limits: `../aurelia-capabilities.md` §13.2 (CAP).
Scope: step 1 only, a new section in the shared `<inspector-view>`, so it appears in the panel's Components tab and in the Elements sidebar. The SVG graph is step 2 and gets its own spec. It reuses this section's data, and step 1 adds no placeholder or "graph" button for it.

---

## 1. Acceptance -> UX decision map

| # | Acceptance (analysis A5) | Where specified |
|---|---|---|
| R1 | For each view-model property, list the template bindings, `@watch` watchers and getters that depend on it ("used by") | §2.1, §2.2 |
| R2 | For each getter, list what it reads ("reads") | §2.1, §2.2 |
| R3 | Links from a binding to its row in the Template section | §3.2 |
| R4 | Observers on other objects (a service) show the object's class name | §2.2 (path label + class hint) |
| R5 | A component without bindings shows "No reactive dependencies" | §2.3 |
| R6 | Works on the minified production build | §6, §7 |

## 2. Mockups

### 2.1 Default: panel, wide, `user-card` selected

The section is named **Reactivity**, not "Dependencies". The DI section is already titled "Dependencies" in non-enhanced mode (`diSectionTitle`), and two sections with the same name would confuse users and screen readers. It sits directly after **Computed** and before the DI section. The header count is the number of top-level nodes.

```
| <user-card>                                              [<>][{}] |
| > Properties                                                   3 |
| > Computed                                                     2 |
| v Reactivity                                                   5 |
|   v email                                            1 used by   |
|     v Used by                                                    |
|         ${email}                                     text        |
|   v initials                                get   1 reads 1 used by|
|     v Reads                                                      |
|         name                                         this        |
|     v Used by                                                    |
|         ${initials}                                  text        |
|   v isAdmin                                 get   1 reads 1 used by|
|     > Reads                                                      |
|     > Used by                                                    |
|   v name                                             2 used by   |
|     v Used by                                                    |
|         initials                                     get         |
|         ${name}                                      text        |
|   > role                                             2 used by   |
| > Dependencies (DI)                                               |
| > Template                                                    7  |
```

This is one `<tree-view>` with three levels:

| Level | Row | Label | Badges (right-aligned, `TreeBadge`) |
|---|---|---|---|
| 1 | observed property or getter | own key (`name`), or the AST path for a foreign object (`counter.count`) | `get` for a getter; class hint for a foreign object (§2.2); `N reads`, `N used by` (zero counts omitted) |
| 2 | group | "Reads" / "Used by" (a group with no entries is not rendered) | none |
| 3 | entry | a binding: its expression rendered from `binding.ast` (same renderer as the Template section); a getter: its name; a read: the key or path | kind word, the same words the Template section's `bindingTypeLabel` uses (`text`, `prop`, `interp`, `attr`), plus `watch`, `get`, `this` (own property) |

Order: own properties and getters first, alphabetical, then foreign nodes by path. Entries keep the order the hook returns (subscriber order), so updates do not reshuffle rows.

### 2.2 Foreign objects: `service-scope` selected (minified build)

```
| v Reactivity                                                   2 |
|   v counter                                          1 used by   |
|     v Used by                                                    |
|         ${counter.count}                             text        |
|   v counter.count                         Gr  1 used by          |
|     v Used by                                                    |
|         ${counter.count}                             text        |
```

- The label is the binding's AST path (`counter.count`), never the class name. Minified apps rename service classes (CAP §13.2: `ScopedCounter` becomes `Gr`).
- The class name is a secondary badge in `--text-muted`, with `title` "Class name in this build (may be minified)". It is omitted when the constructor is `Object`.
- An object from a repeat scope gets the badge `repeat scope` instead of the renamed `BindingContext` class name, with the local name as its label (`user.name`).
- Store-backed bindings (`& state`) are shown the same way, with whatever object and key the observer reports. They get no special case.

### 2.3 Empty

```
| v Reactivity                                                   0 |
|     No reactive dependencies                                     |
```

`.empty.small`, using the exact text from R5. It is shown when the component has no connectable bindings, watchers or getters with observers. The section stays visible with a count of 0, so users learn that the feature exists. That differs from Computed, which hides itself when empty. It is deliberate, because "nothing reactive here" is an answer in itself.

### 2.4 Loading

```
| v Reactivity                                                 5 |
|   ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔ (accent bar)|
|   v email                       (old rows, opacity .6)  1 used by|
|   ...                                                            |
```

DC §7: keep the old rows, dim them to 60%, and show the thin `--accent` bar. Pass `busy` to `<tree-view>`, which already supports it. On the very first load, with no old data, the body is the bar alone, with no "Loading..." text and no spinner.

### 2.5 Error and unsupported

```
| v Reactivity                                                     |
|   ! Could not read reactive dependencies: <message>     [Retry]  |
```

Use the same pattern as every enhanced section: `<state-notice state="error" retry-label="Reactivity" ...>` above the body, fed from `sectionErrors.reactivity` with `retry('reactivity')`.

Aurelia 1: the section is shown with `.empty.small` "Not available for Aurelia 1." (DC §7 "Partial / unsupported"), not hidden.

### 2.6 Stale (component detached)

The existing inspector stale header applies. The section keeps its last rows, dimmed, and stops refreshing. Jumps (§3.2) are disabled while the component is stale.

### 2.7 Narrow: Elements sidebar at 220px

```
+------------------------------------+
| v Reactivity                     5 |
|   v initials           get 1·1     |
|     v Reads                        |
|         name              this     |
|     v Used by                      |
|         ${initials}       text     |
|   > name                   0·2     |
+------------------------------------+
```

Below 320px (container query on `.section-body`, never a viewport query), the level-1 counts collapse to `reads·used by` (`1·1`). The full words stay in the badge's `word`/`aria-label` and `title`. Labels ellipsize with the full text in `title`. There is no horizontal scroll. The indent is the standard 12px per level, so three levels cost 36px.

## 3. Interaction details

### 3.1 Selection and expansion

- A single click on any row only selects it (`aria-selected`, focus). It never navigates (lesson 3). The disclosure triangle toggles expansion. These are existing `<tree-view>` semantics.
- Default expansion: groups and entries start expanded, which is the `<tree-view>` default (`collapsed` is empty). When there are more than 8 level-1 nodes, level-1 nodes start collapsed, so the first screen stays a scannable list of names. Expansion state is kept per node id across refreshes, so ids must be stable (§6).
- Type-ahead, Home/End and `*` come from `<tree-view>` for free.

### 3.2 Open (double click / Alt+Enter)

"Open" is `<tree-view>`'s `onOpen`, run by a double click or by Alt+Enter (§4).

| Row | Open does |
|---|---|
| Binding or watcher entry | Expands the Template section if it is collapsed, expands that binding (`expandedBindingIds[id] = true`), scrolls it into view, and moves focus to it. The live region says "Showing binding in Template". |
| Getter entry (in "Used by") | Focuses that getter's own level-1 node in this tree and expands it. |
| Own-property entry (in "Reads") | Focuses that property's level-1 node. |
| Foreign read, or a level-1 or group row | Nothing. The row gets no "open" affordance and no `title` hint. |

When the target binding is not in the Template section (it was created after the template snapshot, for example a new repeat item), refresh the Template snapshot once and retry. If the binding is still missing, the live region says "Binding is no longer in the template" and focus stays put.

### 3.3 Freshness

- The data loads lazily, when the section is first expanded and when the selected component changes. This is the same lifecycle as the other enhanced sections (`loadEnhancedInfo`).
- While the section is expanded, it reloads on a property-changed push (or a change the fallback poll finds) for the selected component, debounced 150 ms. A getter's reads reflect its last evaluation, so a branch in a getter can change them. The section `title` says "Dependencies as of the last evaluation".
- The section has no refresh button. The general inspector refresh covers it.

## 4. Keyboard

The only new binding is Alt+Enter = Open, added to `<tree-view>` itself (`case 'Enter'` with `altKey` calls `open`, otherwise `activate`). It then works the same in every tree: the Components tree gets keyboard "reveal" parity with double click, and it matches Timeline's existing Alt+Enter "Go to component".

| Key | Action | Scope |
|---|---|---|
| Up/Down, Left/Right, Home/End, `*`, type-ahead | `<tree-view>` navigation | Reactivity tree |
| Enter / Space | select | Reactivity tree |
| Alt+Enter | Open (§3.2) | Reactivity tree, and every other tree-view |
| Tab | leave the tree (one tab stop, roving tabindex) | |

Clash check:
- The Alt+Enter handler sits on the focused tree element, not on `window`, so it cannot fire elsewhere. Chrome's own Alt+Enter (open the omnibox entry in a new tab) only fires in the address bar, and DevTools reserves no Alt+Enter in an extension panel.
- No clash with the existing Alt+P/E/O/H/S/C. Those use `event.code` letters, and the inspector's handler ignores Enter. No Ctrl+[ / Ctrl+] (tab cycling) and no Ctrl+E/L/F (Timeline, search).
- No global shortcut for the section. Other sections have none, and every free Alt letter we take now limits later features. Rejected: Alt+R. It does not clash today, but it is better left for step 2 ("show graph").

The keyboard path with no mouse: select a component in the tree, Tab to the inspector, Tab to the "Reactivity" header, Enter to expand, Tab into the tree, Down to `${initials}`, Alt+Enter, and focus lands on the Template binding row. Escape stays unused.

## 5. Accessibility

- The section header is the standard `button.section-header` with `aria-expanded` and `data-section="reactivity"`.
- `<tree-view label="Reactive dependencies">` gives `role=tree`, `aria-level`, `aria-setsize`/`aria-posinset`, `aria-expanded` and roving tabindex. All of these already exist.
- Badges must not rely on colour. Each badge's `word` gives the spoken form ("getter", "1 read", "2 used by", "text binding", "class Gr, may be minified"), so a row reads as "initials, getter, 1 read, 1 used by".
- Rows that can be opened carry `aria-keyshortcuts="Alt+Enter"` and the `title` "Double-click or Alt+Enter to show in Template" (or "...to go to getter").
- Live region: reuse the inspector's polite region for the jump messages in §3.2. Errors use `role=alert` through `<state-notice>`.
- Contrast: badges use `--text-muted` (AA), never `--text-faint`.

## 6. Design constraints (implementation checklist)

- Reuse, no new components: `<tree-view>` for the list, `<state-notice>` for error/unsupported, `.empty.small` for empty, and the Template section's expression renderer and `bindingTypeLabel` for entry labels and kinds. Do not use `<property-list>`: there are no values to show or edit here, and values already live in Properties and Computed.
- No new CSS tokens. Expressions use `--size-code` and the code font through the existing tree label style. Badges use the existing tree badge style. Row height is `--row`.
- Template logic goes in getters on `inspector-view` (`showReactivity`, `reactivityNodes`, `reactivityCount`, `reactivityUnavailableMessage`), following CLAUDE.md.
- Node ids must be stable across refreshes and must use no minified names. Level 1: `<ownerId>:<key>` for own keys, `<ownerId>:path:<ast path>` for foreign ones. Level 2: `<l1>:reads` / `<l1>:usedBy`. Level 3: `<l2>:<bindingId | getter key | read key>`. The `bindingId` must be the same id the Template section uses for that binding, so the jump in §3.2 can find it. **Architect:** please confirm that Template binding ids are stable across snapshots. If they are not, the jump needs a shared id from the hook.
- Hook contract (for the Architect, not a UI decision): one call per component returns `{ nodes: [{ key, label, isGetter, foreign?: { path, classHint, isRepeatScope }, reads: Entry[], usedBy: Entry[] }] }`, where an `Entry` is `{ kind: 'text'|'prop'|'interp'|'attr'|'watch'|'get'|'this'|'foreign', label, bindingId? }`. The UI groups nothing on its own side.
- Container queries only (§2.7). Light and dark come from tokens, with no per-theme CSS.

## 7. Tests that encode the requirement

Fixture facts (CAP §13.2): `user-card` has getters `initials` (reads `name`) and `isAdmin` (reads `role`), and `service-scope` reads `counter.count` from `ScopedCounter`. The analysis hints mention `count`/`double`, but the fixture has no `double`. Use `user-card` instead of adding one.

- Unit (hook): mangled-shaped fakes `{ obs: { o: Map } }`, observers `{ o, k, subs }`, and a computed `{ o, $get, obs }` keyed only through `$observers` produce the node list above. An `InterpolationBinding` is read through `partBindings`.
- Unit (UI, `createFixture`): the empty data renders "No reactive dependencies". The error renders a `state-notice` with Retry. With more than 8 nodes, level 1 starts collapsed. A single click on a binding entry does not change `expandedSections.template`. A double click and Alt+Enter both expand it and focus the binding row.
- e2e on a `--mode production` fixture build (CAP §13.0: plain `vite build` is not minified, so it does not prove R6). For `user-card`, `name` lists `initials` (get) and `${name}` (text) under Used by, and `initials` lists `name` under Reads. For `service-scope`, a node labelled `counter.count` exists. A component with no bindings shows the empty text. **The fixture has no such component.** Add a bindings-free one (for example `<static-badge>` with plain text), or cover R5 in the unit test only. The PO decides which.
- Keyboard e2e: the path in §4 ends with `document.activeElement` inside the Template binding row.

## 8. Open questions

1. Should a foreign node whose object is a registered service offer "Open in Services" (reusing the Services tab's selection API)? Proposal: not in step 1.
2. Should `@watch` watchers that are not in the fixture get a fixture addition, so the `watch` kind is covered by e2e and not only by a unit test? Proposal: unit test only.
3. Is the "more than 8 nodes start collapsed" threshold right, or should it be a fixed "always collapsed"? Proposal: keep 8. `user-card` (5 nodes) then opens fully, which makes the e2e assertions simple.
