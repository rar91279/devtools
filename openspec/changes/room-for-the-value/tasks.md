## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: the default ratio; a stored ratio wins; the title holds the words.
- [x] 1.3 The ratio.
- [x] 1.4 The container query and the titles.
- [x] 1.5 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.6 Docs in sync: `messaging.adoc`, `sources-pane.adoc` if they name a width; one line in `CHANGELOG.md`.
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [ ] 2.1 [e2e] both fixtures: a message preview shows more than its first key at 1,280 px; the Sources pane at 240 px shows the value of a string.

## Results

Built. Points of `design.md`:

- **Ratio:** Timeline and Problems pass `default-ratio="0.6"`; Enter and a double-click on the separator store and show the default again. Stacking below 720 px is unchanged.
- **Tooltip:** a row has no title of its own. The mode, "not bound" and the kind had their words only on the label that is now hidden; the title of the value holds the value. The title of the name holds what is known about the property, so the words went there, on a line of their own.
- **Container:** `inspector-view` is the container on every surface and as wide as the pane, so the rule names `sources-app`. The Elements pane and the panel keep the words.

Decided while building:

- The words are hidden from view only; screen readers still read them.
- "get set" goes with "get": it stands in the same place.
- The sentence for a field that only the view writes names `fromView` already, so the title does not repeat it.
- Only property rows change. Reactivity and the template bindings keep their mode at every width.
- Two requirements of `component-inspector` said that the words always show; they are in the delta.

Bytes: 0. hook.js 259,890; hook-plugins.js 19,866; hook-agents.js 29,972; prehook.js 3,714.
