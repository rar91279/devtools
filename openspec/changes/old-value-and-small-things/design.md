## Context

The hook sends `previous` already. The decision of 2026-12-28 replaces the one of 2026-12-27 (`value → text`).

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. Every place that writes `<expression> → <target>`: Updates, badge of the tree, bindings in the Profiler, "Called by" in Resources, the performance track, agents. All get "in".
2. A value that equals the old one, and an old value that is `undefined`.
3. Whether `logToConsole` takes `{ kind: 'service' }` without a hook change, on both versions.
4. Why `nav-bar` has the Validation heading.
5. The link schemes of Cursor and Windsurf in their documentation. No IDE is started.

## Decisions

- An old value is never invented: no known one, no arrow.
- `click → increment()` keeps its arrow: it leads from an event to its handler.
- A long pair is cut at the end of the row, the full text is in the title.
- Editors: `cursor://file/…` and `windsurf://file/…` in the form of VS Code. ASK USER 1. They stand after VS Code.
- The service menu is the shared row menu. Not for a service that is not created.
- A stored divider position wins over the height of the rows.

## Risks

- Two values in a narrow row. The start of both must stay readable: check at 240 px.
