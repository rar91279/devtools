## Context

Read on HEAD `d3d6bc93`. `index.adoc` (193 lines): intro (two surfaces), Install, Open the inspector with about 45 lines of panel reference (`:84-128`), Apps in iframes, Detection notices, Narrow layouts, theme. `nav.adoc` has "Panes and Console" with `sources-pane.adoc`. `plugins.adoc:24-27` fixture paragraphs, `:32` "It has a `plugin` badge"; `inspector-view.html:300-304` renders no badge. `docs/user-guide.md:803`, `:2570-2575` fixture text. `e2e/docs/screenshots.spec.ts:842` the `elements-pane` shot.

## Verify first

1. Check the user-guide sections that mirror `index.adoc` (`## Install and open`) and the tests that compare docs and code (`tests/*docs*`, the shortcuts table test) so moved text keeps passing.
2. Read the Plugin API types in `src/hook/plugins.ts` and `src/shared/types.ts` (`PluginContent`, `PluginSection`, `PluginRow`, `PluginAction`, `PluginTable`, the registration) and copy them as they are, without internal fields.
3. Check how the hook treats a second registration with the same id (it replaces it in `registry`) before writing the sentence.
4. Check the `devtoolsShot` helper can set the pane width and the dark theme for the new shot (the `components-dark` shot is the pattern).

## Decisions

**D1** "First minute": 1. Open DevTools and the *Aurelia* tab. 2. Press Alt+P and click an element to inspect its component. 3. Press Ctrl+K to go to any tab or component. 4. In Elements, the *Aurelia* pane shows the selected element's component.

**D2** `panel-basics.adoc` takes `index.adoc` `:84-128` unchanged (header, app switcher, tab list, status bar, toolbar order, keys, palette with its image); `index.adoc` links to it. Anchors used elsewhere (grep `xref:index.adoc#`) move with their text.

**D3** Plugin API types in a `[source,ts]` block after the example; the replace and ship sentences under it.

**D4** Fixture paragraphs move word for word to `e2e/fixtures/README.md` ("Trying the plugin tabs on the fixtures").

**D5** New shot `elements-pane-narrow-dark` at about 260 px in the dark theme; the developer adds the spec case and the `image::` line, QA runs it.

## Noise check (UX expert)

The start page shrinks to what a new user does first; the reference stays one click away.

## Not done

- No page move for the side panes (true at HEAD in the nav).
- 3.86: QA regenerates `router-history.png`, `messaging-subscribers.png`, `messaging-child-aggregator.png` in its screenshot run.
