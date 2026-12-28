## Context

Tokens `--space-1` to `--space-5`; `tests/spacing.spec.ts` refuses raw px. The numbers of the audit were measured by an agent, only some were seen on a picture.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. Each point in the style files. Drop what is not true and name it in Results.
2. Whether a shared rule exists that the place overrides: then delete the override.

## Decisions

- Follow the majority; no new style.
- Delete before adding.
- What section 5 of the audit leaves out stays out, also the 1 px between name and buttons of a head.

## Risks

- A shared rule moves places nobody looked at: the QA compares screenshots of all tabs.
