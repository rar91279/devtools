# Market research and UX comparison, 2026-12-23

Five independent read-only agents (React, Vue, Angular/Ember/Svelte/Solid/Preact, Aurelia users' requests, UX and DevEx), told not to read the earlier research. Their gap claims were then checked against the source and the user's decisions. "Reproduced" means run in a browser, "read" means seen in our code, "reported" means one agent's finding that was not checked again.

## 1. Result

Feature parity is no longer the problem: almost everything React, Vue and Angular DevTools can do is here. What is left is one real bug, dead help links, answers that are hard to find, and a few small gaps.

## 2. Proposals

| # | Finding | Evidence | Who does it better | Size |
|---|---|---|---|---|
| P1 | The picker and the highlight fail over a modal `<dialog>`, the default of `@aurelia/dialog`: the pick returns nothing, the click reaches the app's own button, and the box is painted under the dialog | reproduced in Chromium with `src/hook/overlay.ts` and a stub page (`show()` works, `showModal()` does not); Outline updates (`updates.ts:233`) has the same host (read) | Vue v9 beta draws the highlight in a popover ([release](https://github.com/vuejs/devtools/releases/tag/v9.0.0-beta.0)); React has the same bug open ([#37534](https://github.com/react/react/issues/37534)) | S/M. A popover fixes only the painting: content outside a modal is inert, so the picker also needs its catcher inside the dialog or listeners on `window` |
| P2 | "User guide", "Troubleshooting" and "Why?" open a 404; the install steps clone the original repo, not this fork | reproduced (404); `settings-page.ts:34`, `state-notice.ts:21`, `README.md:67`, `user-guide.md:126`, `index.adoc:33` | all | S. Link target is a user decision; recommended https://rar91279.github.io/devtools/ |
| P3 | Aurelia 2 `virtual-repeat` rows read "Context object" and get no Repeat context; `$previous` (beta.27) is unknown | read: `scope-chain.ts:79,112`, `reactivity.ts:191`; not reproduced, the fixture has no virtual-repeat | - | S. Hook bytes; testing the real plugin would need a new fixture dependency (user decision), a stub does not |
| P4 | Reactivity, the answer to "why does this not update", is the last section under Internals | read: `inspector-view.html:318-411` | Angular's header button, Vue's tab | S. Move it under Updates, collapsed |
| P5 | The update cause needs a second recorder: "Record the Timeline to see what caused each update" | read: `inspector-view.html:292` | React: one option | M. Measure the hook cost first |
| P6 | Agents cannot look inside an object, limit the tree, or ask why something updated | read: `agent-tools.ts:21,250,256` | Vue v9 agent package, react-devtools-cdt-mcp, Angular `signal_graph` | M. Read by path, `rootId` and `depth`, areas for updates and reactivity |
| P7 | A custom element that is not registered, or misspelled, renders nothing and nothing says so | read: nothing in the guide or `src/`; [aurelia #2432](https://github.com/aurelia/aurelia/issues/2432) (Jun 2026) | - | M. Hyphenated tags with no controller and no `customElements` definition; false positives are the risk |
| P8 | Booleans must be typed as true or false | read: no checkbox in `property-list` | React, Vue | S. Only inside the open editor |
| P9 | Save points up and Load points down, the reverse of Chrome | read: `base.css` icons `export`, `import`; Chrome's side reported | Chrome, React | S |
| P10 | The guide exists twice (43,000 and 46,000 words) and is synced by hand | counted | Vue: one or two lines per feature | M. Keep Antora, reduce `user-guide.md` to the introduction and links |
| P11 | Watches end on a page reload | guide, "Log changes and pause on change" | Angular 22.2 | M. The component selection is already restored by name path |
| P12 | Attribute rows in the tree do not name their host tag | reported (`components.png`) | Angular `a[RouterLink]` | S |

Smaller, reported only: "not rendered" filter in Resources; one order for the Sources and Editor buttons (Messaging differs); file actions of the narrow recorder toolbars in the existing "More actions" menu; a copyable `.d.ts` for plugin authors; a tree filter for dirty-checked components.

Measure or watch, do not build yet:

- Record origins on by default: Chrome's Initiator always records. It is off because it slows dispatch and publish (`devtools-settings` spec), so measure first.
- Links from the Performance panel to a component (Angular 22.1): needs a Chrome flag, and our spec rules out the undocumented `urlScheme` argument (architecture.md:530).
- `else if.bind` (merged after rc.2) and error boundaries (open PR) in Aurelia 2.

## 3. What users ask for

- Aurelia: the one strong request, the binding context of any selected element, is solved. Medium: detection, errors without a component name, views that do not update; mostly covered. Everything else is one voice each. Fresh public demand is small: 1 Stack Overflow question since January 2025.
- Other tools: the most reactions go to a missing tab, a slowed page and outdated store builds, not to missing features.

## 4. Better than the others, keep

Leak check with reasons, Updates rows with old and new value, Profiler rows that name the awaited request, Router "Check match", Messaging with subscriber owners, forcing branches, the DI view, Aurelia 1 and 2 in one extension.

## 5. Dropped because of user decisions

Context menu entry; "copy for agent"; a visual dependency graph (closed 2026-12-14); removing the i18n and Validation rows from Plugins (kept 2026-12-18); Firefox; the `debugger` permission; a Vite-hosted mode.

## 6. Not checked

No competitor tool was run; claims about them come from docs, source and issues. The UX comparison used our screenshots, guide and templates, not the running extension. Chrome Web Store pages and Reddit were not reachable. Issue counts rest on titles.
