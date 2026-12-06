# Design

## Fixture card (v2, top of the home page, before the Counter card)

Off:
```
Plugins
Plugins are off. Turn on plugins (i18n, validation, dialog and the Cart page-API plugin)
```
"Turn on plugins (…)" is a link to the current path with `?plugins` added (other query parameters kept).

On:
```
Plugins
Plugins are on: i18n, validation, dialog, Cart. Open Forms to see validation. Turn off plugins
```
"Forms" links to `/forms?plugins`; "Turn off plugins" removes `plugins` from the query. The nav bar shows "Forms" after "User 1" while on (`nav-forms`).

The links are full page loads (`href`, `external` for the router), because plugins register at startup.

## Fixture card (v1)

Same words with "V1 Cart" instead of the list: "Plugins are off. Turn on the page-API plugin (V1 Cart)" / "Plugins are on: V1 Cart. Turn off plugins". `?plugin` registers `{ id: 'v1-cart', label: 'V1 Cart', api: 2, panel, onAction }` as the e2e test does today (the test switches to the parameter).

## Check in real DevTools

On `/forms?plugins`: Plugins tab lists "Cart", "Dialogs", "i18n" (order by `order`, then label); i18n shows "Current locale" `en`, "Available locales" `en, de` and "Change locale"; Dialogs shows "Open dialogs" ("No open dialogs" until the fixture dialog is opened, then a table row); Cart shows "Items" and "Add item"; the forms page component's inspector shows "Validation" with "Errors" and "Validate now". Any empty, wrong or confusing content found is fixed in this item when it is a copy or a small data fix, else listed in `backlog.md` round-13 candidate 6 with the reason.

## Lockfiles

Fixture `bun.lock` files keep no `private-registry.example` URL.
