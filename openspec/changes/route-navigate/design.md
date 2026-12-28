## Context

`prefill()` builds the path with `routePath(chain)`; `go()` sends the field. `PARAM` finds `:name` with constraint and optional mark.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. Which patterns need an input: `:id`, `:id?`, `*rest`, `{{…}}`, and the Aurelia 1 forms.
2. That a route whose parent has a parameter counts as one with a parameter.
3. What the empty path, the fallback and a redirect give.

## Decisions

- Parameters are read from the patterns of the whole chain, not from the current path: an active `users/:id` keeps `Use in Navigate`.
- An optional parameter and a wildcard count as parameters.
- `Navigate` shows the path in the field, then goes the same way as Go: the result line and errors are the same.
- A route without a path keeps `Use in Navigate`.
- Title: `Go to /about in the page`.

## Risks

- The button changes the page. Its word says so; single and double click stay harmless.
