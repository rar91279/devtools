## 1. Build

- [x] 1.1 Verify first: each point of `design.md`. Drop what is not true and write the reason into Results below.
- [x] 1.2 Tests first: no parameter; own, parent, optional and wildcard parameter; active route with a parameter; double-click and Alt+Enter only fill; a failed navigation.
- [x] 1.3 The button.
- [x] 1.4 The words in the word table.
- [x] 1.5 Update or add the e2e spec, do not run it. Wait for state, never for a fixed time.
- [x] 1.6 Docs in sync: `router.adoc`, `shortcuts.adoc`; one line in `CHANGELOG.md`.
- [x] 1.7 `bun run lint`, the touched unit tests and `bun run build` are green; the four byte bars hold. Write the bytes into Results.

## 2. QA (one QA at the end of the round)

- [x] 2.1 [e2e] both fixtures: `about` goes there at once; `users/:id` fills the field with the parameter selected.
- [x] 2.2 [e2e] Aurelia 1: "Navigate" on the open `about`, and a double-click on the button, end without an error and without 5 s of a dimmed tree.

## Results

Built. Points of `design.md`:

- **Patterns:** the recognizers of both versions read a parameter or a wildcard only at the start of a segment (`:id`, `:id?`, `:nr{{…}}`, `*rest`), so that is the rule. `at-12:30` is a plain path.
- **Parent:** every pattern from the top of the tree down counts, also that of an active parent.
- **Empty path, fallback, redirect:** the home route goes to `/`, a default child to its parent, a redirect to its own path, from where the router redirects. A fallback is a setting, not a row.

Decided while building:

- "A route without a path" in the design means the root row and `(lazy)`, the hook's name for a path that is not known before the import. A home route has a path, the empty one, and gets `Navigate`.
- A pattern with a leading slash gave `//about` in the field, which Aurelia 1 can open as another site. The path is now built without the outer slashes of its segments, also for `Use in Navigate`.
- One button changes its words, so it keeps the focus after the click.

After the review: on Aurelia 1 `navigate()` to the open path sends no event, so the tab waited 5 s and then said "did not start". The tab now reads a new snapshot after the call and ends when it shows the path as current. Go and Enter had the same gap.

Bytes: 0. hook.js 259,890; hook-plugins.js 19,866; hook-agents.js 29,972; prehook.js 3,714.
