# Tasks

TDD order: in each group, write the failing test first, then make it pass. Every group ends with `bun test` and `bun run lint` green. E2E groups also need `bun run build` and `bun x playwright test --config=e2e/playwright.config.ts <spec>`.

## 1. Model and layout (pure)

- [x] 1.1 `tests/reactivity-graph.spec.ts`: `buildGraph` on the `user-card` shaped snapshot (vertices, merged duplicate edges, foreign node), getter depth, cycle, barycenter order on a small crossing case, widths clamped with a fixed `measure`, 120-vertex timing bound, cap at 121. Implement `src/sidebar/reactivity-graph.ts`.

## 2. Section UI

- [x] 2.1 `tests/inspector-view.spec.ts`: switch default and stored view, graph renders one `role=button` per vertex with the spoken names, highlight via keyed `related`, click selects, double click and Alt+Enter call the open path, keyboard Up/Down/Left/Right/Home/End, cap text and "Show list", refresh keeps focus by id. Implement in `inspector-view.ts|html`, styles in `sidebar-app.css` (tokens, container query at 480 px, forced colors), `PREF_REACTIVITY_VIEW` in `preferences.ts`.

## 3. E2E, docs, build

- [x] 3.1 `e2e/tests/reactivity.spec.ts` (panel): Graph on `user-card`, the `name → initials → ${initials}` chain, double-click opens the Template binding, Right Right keyboard path; the narrow sidebar test stores `graph` and still shows the list.
- [x] 3.2 Sync `openspec/specs/reactivity-section/spec.md`; user guide and Antora `components.adoc` Reactivity text ("Graph view"), screenshot in `e2e/docs/screenshots.spec.ts`; drop "There is no graph view yet." from Known limitations.
- [x] 3.3 `bun test`, `bun run lint`, touched e2e and `bun run build` green.
