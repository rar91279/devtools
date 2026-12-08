# Design

## Context

HEAD `6eca505` (names binding, lines not). `inspector-view.html` Injected rows render the name as text and, with `canShowRegistration`, a `link-btn dep-show` button "Show in Services" calling `showDependency(dep)`; the container hierarchy uses `link-btn container-owner` on the owner's name. `showDependency` passes `dep.registrationName ?? dep.name`.

## Decisions

**D1 Name as link.** With `canShowRegistration` the name renders as `<button type="button" class="link-btn dep-name">` (title and `aria-label` "Show <name> in Services", `click.trigger="showDependency(dep)"`); without it as today's text. The label uses the shown name, the call keeps `registrationName ?? name`. The `dep-show` button and its CSS go. One tab stop per row.

**D2 Words.** The glossary entry "Show in Services" stays the action's name (title, `aria-label`, More actions item); only the visible text of the per-dependency control is now the name.

## Measurement

Not a recording path.

## Risks

- Tests and docs that click `.dep-show` move to the name; `grep` for `dep-show` and "has **Show in Services**" before closing.

## Results

- The link is one `<button class="link-btn dep-link">` that keeps the `dep-name` or `dep-key` class of the plain name, so the code font and ellipsis stay; `button.dep-link` gives it the accent colour and the hover underline of `button.container-owner`. No view-model change: `canShowRegistration` and `showDependency` are reused.
- The label and title use the shown name (`instanceName`, else the key name), as before for every fixture row since both names were the same there.
- Unit: "Name link calls Show in Services" and "shows the instance name as the link" failed before the change; "Pane has no button" already passed, since the pane never had the button.
- E2E: the v2 `services.spec.ts` case passes once, the Aurelia 1 case three of three (`--repeat-each 3`).
- No docs screenshot shows the Dependency injection section, so none was regenerated. The glossary in `design-constraints.md` names no per-dependency button and is unchanged.
