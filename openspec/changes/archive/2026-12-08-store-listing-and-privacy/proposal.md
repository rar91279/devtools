## Why

The repo has no store listing text, no store-size screenshots and no permission justification, and `PRIVACY_POLICY.md` (dated August 14, 2025) contradicts the manifest: it lists a `scripting` permission that does not exist, says nothing is saved (settings and filters are in `localStorage`; Save profile and Export write files the user chose), and does not mention the request to a local IDE for Open in editor. The manifest declares `activeTab`, which no code in `src` appears to use; an unused permission is a store review risk.

Roadmap feature id: `store-listing-and-privacy` (roadmap "Next: round 22", item 7; architecture §28 R22-7; `closeout-round-22.md` #21-#23).

## What Changes

- Permission audit: each manifest entry mapped to the code that needs it; `activeTab` removed if unused (ASK USER round 22, default yes); `host_permissions` kept and justified.
- New `docs/store/listing.md`: name, short and long description, category, single purpose, one justification line per permission, no-remote-code statement, data-use answers.
- Store images: an opt-in `STORE=1` pass of `e2e/docs/screenshots.spec.ts` writes five 1280x800 screenshots and a 440x280 small promo tile to `docs/store/`.
- `PRIVACY_POLICY.md` rewritten to match the manifest and the code.

## Capabilities

### New Capabilities
None (`release-packaging` is created by `rc1-version`).

### Modified Capabilities
- `release-packaging`: ADDED "Permissions are justified", "Privacy policy matches the build", "Store images".

## Impact

`manifest.json` (only if `activeTab` goes), `PRIVACY_POLICY.md`, new `docs/store/listing.md` and `docs/store/*.png`, `e2e/docs/screenshots.spec.ts`. No `src` change unless the audit finds a use. No new permission, no dependency, no pre-hook bytes. Nothing is uploaded.
