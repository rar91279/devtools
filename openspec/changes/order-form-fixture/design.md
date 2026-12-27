## Context

A component on the start page would change the counts in many specs.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. Which specs count routes, links in the navigation or resources: a new route may change them. Leave the page out of the navigation bar when that saves changes.
2. Whether the compat fixture needs it: no.

## Decisions

- Names of a real order form: `customerName`, `customerEmail`, `street`, `discount`, `subtotal`, `shipping`, `total`, `canSubmit` and so on. Every field is bound in the template.
- About 100 boxes: `subtotal`, `tax`, `shipping` and `discount` lead to `total`, that to `canSubmit`.
- One field `internalNote` that nothing observes and one frozen object `limits`: R99/21 needs them.
- The same names in both apps.

## Risks

- More than 300 boxes would show no drawing at all: count them.
