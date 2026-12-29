## Context

`editor-link.ts` already holds the parts (`defaultPreset`, `belowBase`, `viteFilePath`, `viteOpenUrl`, `askVite`); what stands twice is how they are put together. `SourceLocator.text` keeps the first text of a script; for a moment after a reload DevTools gives the text of the source instead of the served one.

Contracts: `architecture.md` section 4. New in `types.ts`: nothing.

## Verify first

1. Write the differences of the two callers down before merging: the link handler reveals in Sources without a sentence, Editor shows one; a file outside the project; an address that may not be asked. Differences in the answer stay, differences in the rule go.
2. The fault after a reload was seen only in a Linux container. Reproduce it with a stubbed list of scripts.
3. Not found has two causes: no text holds the class, or the map has no place. Look again for both, once.
4. There are three locators: two in `devtools.ts` and one in the debug host. The rule goes into the locator.
5. `source-sites.ts` looks up many places of stacks; it must not ask for a missing map again and again.

## Decisions

- The shared function returns what happened; each caller has its own words.
- Two clicks at once share the second look.

## Risks

- **A real call to `/__open-in-editor` starts the editor of the user.** Every test answers it with a stub and proves that the stub is active before the click. No hand check on a real dev server.
