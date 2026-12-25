## Context
Rulings in `docs/team/roadmap.md`; not reopened here. All places are in `inspector-view`, shared by the panel, the Elements pane and the Sources pane.

## Verify first
- The scope chain section lists `$first`, `$last`, `$middle`, `$even` and `$odd` on both versions, also for an element inside a repeat view. If one version does not, say so and keep the line there: no question may lose its only answer.
- The Reactivity tooltip stands on the section button; "Pause when it changes" is a `menuitemcheckbox`, whose title must not replace its name.

## Decisions
- **2** Hidden when `diEmpty` and no section error. "Not available for this build." is another reason and stays.
- **11** `kindLabel` is empty for a custom element, and then no element is drawn. "custom attribute" and "template controller" stay.
- **16** A row with "No", "none", 0 or "–" is left out. Name, Server HTML and Template stay. The title of Native `<slot>` stays on the row when it shows. With only Name left the section still shows.
- **17** After 16 in the same change: Definition then holds Containerless and Shadow DOM exactly when true. A template with neither bindings nor controllers has no Template section any more.
- **18** The filter that keeps the flags out of the repeat context stays; only the muted line goes, and the first and last flags of repeat items in Template.
- **12** "== $au0" stands after the name, muted, in the Elements and Sources panes. Title "Type $au0 in the Console to use this component"; screen readers hear "In the Console: $au0". The name is cut before it. The tree rows of the panel stay as they are.
- **24, 26** The texts of the rulings, word for word.

## Answers that must stay
Does it use shadow DOM, is it containerless, does it capture: Definition, when true. What does it inject: the section, when there is something. Which item of the repeat: `$index` and `$length`, the flags in the scope chain.

## Noise review
Gone: up to seven Definition rows, one section, one label, three tags, one line. New: nothing.

## As built
- Verified: Repeat context and the scope chain read their values with the same code (`valuesOf` in `src/hook/scope-chain.ts`), so the scope chain lists the five flags on both versions, for a component in the item and for an element of the repeat view. Unit tests cover all four cases.
- "== $au0" stands last on the line, after the Star button, as in Elements. At 240 px a name and a kind that do not both fit are cut together, as before.
- With an empty Dependency injection hidden, its own open state per component had no use left and is gone: the section uses the remembered state like every other one. A component that injects nothing on the first read and something later now shows the section open.
- After Retry the focus moves once the view has rendered, and to the header when the section is gone.
- `detection-status-ui` said the section is never hidden and named "Injects no services."; it is changed too.
- `isFirst`, `isLast` and the three template fields are still in the snapshot; `template-snapshot-fields` removes them.
