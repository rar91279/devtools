## Context

Read on HEAD `e90e8071` (round 80 QA passed, no open product defect). Bytes (built, `dist/` current): `build/hook.js` 254,206 of 260,000, `hook-plugins.js` 16,707 of 20,000, pre-hook 3,714.

- `tests/lean-source.spec.ts` `deadMembers(viewModels, sources, e2e)` builds `wordCounts(sources)` and keeps a member whose name (or kebab form) is counted only at its definition.
- `docs/user-guide.md` line 1038: "Manual checks, once per release in real Chrome (for maintainers):" and five checkbox lines, inside "Log changes".

## Verify first

1. `grep -rn "Manual checks, once per release" docs/` finds only the guide (not an Antora page). If an Antora page has it too, remove it there as well.
2. `tests/docs-structure.spec.ts` still passes after the move (the guide's headings do not change).

## Decisions

**D1 Comment, not code.** The guard is a cheap net; a per-class reference check needs a TypeScript program and is not worth it for a nice-to-have. The `shortcut:` comment names the limit and the upgrade.

**D2 Move, not delete.** The five checks stay useful for releases; `docs/team/release-checks.md` is where maintainers already look (next to `roadmap.md`). The guide's Log changes section ends with its last user sentence.

## Not done

- No per-class dead-member check.
