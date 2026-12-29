## Context

`agentRows` hides and cuts `payload` only. `detail` holds `message` (warnings), `error` (failed handlers and navigations) or what a plugin gave.

Contracts: `architecture.md` section 4. Nothing new in `types.ts`.

## Verify first

1. Reproduce with 50 warnings of 2,000 characters.
2. Which rows hold long texts: look at each layer that writes `detail` and `title`, a plugin's layer too. `title` of a warning repeats its text.
3. **Copy `detail` before writing into it**: the rows belong to the log of the hook, and the panel shows them.
4. The order: a row's payload first, then its texts, then the next older row.
5. The prototype failed two cases of large payloads, because titles took part of the 20,000. Short titles must not count: a cut title makes a row useless. Cut a title only where it is long.
6. `aurelia_read` `warnings` and what `stop` of a recording gives use the same function.
7. A cut in the middle of a hidden value or of a two-part character.

## Decisions

- One limit for all texts of an answer, 20,000, as in the messages area. No second number for the user to learn.
- What is left of a text is its beginning; the word is `truncated`, as today.

## Risks

- An agent that reads many warnings gets fewer full texts. It can ask for one `layer` and a smaller `limit`.
