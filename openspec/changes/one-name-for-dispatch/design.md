## Context

`eventLabel` makes the label for `profiler.ts` and for both uses in `timeline.ts`. The panel shortens with `shortHandler`, but only when the type survived the cut.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. `calledMethodOf("click → dispatch increment")` must name no method, so no *Sources* appears for one.
2. The Profiler matches a slow click with its activity by the start of the name, "click → ". Still true?
3. Compare with a saved profile: an activity of rc.4 has another name than the new one. Does the comparison pair by name? If so, shorten both sides in the panel.
4. Profiler rows named after a script: "Scripts named after their own handler".
5. A type is a text of the template, never a value of the app.

## Decisions

- One rule, imported from `src/shared`. No second pattern.
- The full expression stays in the property `handler` and in the title.

## Risks

- Importing `cause-text.ts` must not pull `profile.ts` into the hook; the measured build did not.
