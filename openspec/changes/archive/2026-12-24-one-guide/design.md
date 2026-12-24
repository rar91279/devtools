## Context
References to the guide: `README.md` (lines 21, 25, 30, 31, 37, 106, 170, 253), `docs/antora/README.md:24`, `CHANGELOG.md:3`, the rc.1 to rc.3 release notes, the `user-docs` spec, the Purpose of `property-watch-and-break`, and three test files. No file in `src/` links to it. No code contract of architecture.md section 4 and no `types.ts` type is involved.

## Verify first
- Compare section by section before deleting anything. Write a list with one line per user guide section: same, moved (to which page), dropped (why), or kept (Timeline).
- Check that the published addresses answer before linking them, and use the page and anchor names of the built site.

## Decisions
- Move first, cut second, in separate commits, so `git show` can prove that nothing was lost.
- `docs/antora/modules/ROOT/pages/timeline.adoc` and `docs/antora/supplemental-ui/*` are not touched, staged or committed. Timeline facts that are only in the user guide stay there under "Timeline: more details" and are reported.
- Old release notes are history. Their links are changed only when the target section is gone.
- The Purpose line of `property-watch-and-break` names `docs/team/release-checks.md` for manual checks.
- `CLAUDE.md` is not edited by the round. Its line on the docs is still true; a better wording is reported to the user.
- The release PDF is built from the Antora pages by `release.yml` and has no input from the user guide. `asciidoctor-pdf` is not installed locally, so QA checks the includes and xrefs with the structure test and an Antora build; the PDF itself is confirmed by the next CI release run.

## Noise review
No UI change.

## Risks
Lost facts: covered by the comparison list. External links to old anchors: the short file keeps the "5-minute introduction" and "Install and open" headings.
