# component-overlay Specification

## Purpose

Defines the page-side highlight overlay and component picker: isolation from the page DOM and CSS, the rect source for each component kind, the label, picker hit testing, click and Escape handling, and the hook methods that drive them.

## Requirements

### Requirement: Single overlay element with a closed shadow root
The hook SHALL draw highlights with exactly one page element, `<au-devtools-overlay>`, appended to `document.documentElement` on first use, except while picking over an open modal dialog (see "Highlight and picker over a modal dialog"). It SHALL have a closed shadow root that holds all overlay CSS and the label. Nothing SHALL be inserted into the page `<head>`.

#### Scenario: Single host with closed shadow root
- **WHEN** a unit test calls `highlight` twice for different ids in happy-dom
- **THEN** `document.querySelectorAll('au-devtools-overlay').length` is 1, its `shadowRoot` property is `null` (closed), and no `<style>` element was added to `document.head`

### Requirement: Overlay host is the highlight box
The overlay host element SHALL itself be the highlight box. Its inline style SHALL start with `all:initial`, then set `position:fixed`, `pointer-events:none`, `z-index:2147483647` and the target rect. While visible it carries `data-component="<name>"`; while hidden it is `display:none`. It SHALL have `aria-hidden="true"`, no `tabindex`, and never take page focus.

#### Scenario: Box matches the component
- **WHEN** a Playwright test injects the hook on the fixture and calls `highlight({ componentId })` for a custom element with a host
- **THEN** `page.locator('au-devtools-overlay').boundingBox()` is non-zero and equal (within 1px) to the host's `getBoundingClientRect()`

#### Scenario: Hidden from assistive technology
- **WHEN** the overlay is shown
- **THEN** the host has `aria-hidden="true"`, no `tabindex`, and `document.activeElement` is unchanged

### Requirement: Page elements are never modified
The hook MUST NOT add or change classes, inline styles or attributes of page elements, and MUST NOT add listeners to page elements, for highlighting or picking.

#### Scenario: Highlighting does not change the page element
- **WHEN** a Playwright test highlights a fixture custom element
- **THEN** the host's `className`, `style` attribute and attribute count are identical to their values before the call

### Requirement: Rect for components with a host element
For custom elements with a host element the overlay rect SHALL be `host.getBoundingClientRect()`. For a custom attribute it SHALL be the rect of the attribute's host element. Custom elements inside a shadow root SHALL be measured the same way; the overlay lives in the top document and is not clipped by the shadow root.

#### Scenario: Custom attribute outlines its host
- **WHEN** `highlight` is called for a custom attribute id
- **THEN** the overlay rect equals the attribute's host element rect and the label reads `<name> (attr)`

### Requirement: Rect for containerless and synthetic components
For containerless custom elements, template controllers and synthetic views the overlay rect SHALL come from a `Range` spanning `controller.nodes.firstChild` to `controller.nodes.lastChild`. When the node sequence is empty it SHALL fall back to the `controller.location` comment. One union rect is drawn.

#### Scenario: Containerless fixture component gets a non-zero rect
- **WHEN** a Playwright test calls `highlight({ componentId })` for the fixture's containerless custom element
- **THEN** `page.locator('au-devtools-overlay').boundingBox()` returns width > 0 and height > 0

#### Scenario: Range is used for a containerless controller
- **WHEN** a unit test highlights a fake containerless controller whose `nodes.firstChild` and `nodes.lastChild` are elements and `Range.prototype.getBoundingClientRect` is stubbed to `{ x: 10, y: 20, width: 30, height: 40 }`
- **THEN** the overlay host's inline `left`, `top`, `width`, `height` are `10px`, `20px`, `30px`, `40px`

### Requirement: Overlay label content
The overlay SHALL show a label with the component name and its size as `W × H` in CSS pixels, rounded. Template controllers show their resource name (`if`, `repeat`). Containerless components add a `containerless` tag.

#### Scenario: Name and size in the label
- **WHEN** a component with a 240 × 96 host is highlighted
- **THEN** the label text contains the component name and `240 × 96`

### Requirement: Overlay label placement and edge cases
The label SHALL sit above the box, left-aligned, move inside the box when there is no room above, and be clamped horizontally into the viewport. A rect fully outside the viewport SHALL draw no box and pin the label to the nearest viewport edge with a direction arrow. A 0 × 0 rect SHALL draw no box and pin the label top-left as `<name> · not rendered`. The overlay MUST NOT scroll the page.

#### Scenario: Zero-size component
- **WHEN** a component whose rect is 0 × 0 is highlighted
- **THEN** the box is not drawn, the label reads `<name> · not rendered`, and `window.scrollY` is unchanged

#### Scenario: Off-screen component
- **WHEN** a component below the viewport is highlighted
- **THEN** no box is drawn, the label is pinned to the bottom edge with a down arrow, and the page does not scroll

### Requirement: Fixed overlay palette
The overlay SHALL use a fixed palette independent of the page theme: box `1px solid #b6307f`, drawn 4 px outside the component so the outline does not cover its edge, with fill `rgba(182, 48, 127, 0.15)`, label name `#f09ac9` and size `#e8eaed` on `#202124`. Under `forced-colors: active` the border SHALL use `Highlight` and the label `Canvas` / `CanvasText`.

#### Scenario: Forced colors
- **WHEN** a unit test reads the overlay's shadow CSS
- **THEN** it contains a `@media (forced-colors: active)` block using `Highlight`, `Canvas` and `CanvasText`

### Requirement: Highlight clearing and result
`highlight({ componentId: null })`, an unknown id and a detached component SHALL hide the overlay without throwing. `highlight` SHALL return `true` when a box or label is shown and `false` otherwise.

#### Scenario: Null clears the overlay
- **WHEN** `highlight({ componentId: null })` is called after a component was highlighted
- **THEN** the overlay host computes to `display: none` and its bounding box is null

#### Scenario: Unknown id is silent
- **WHEN** `highlight({ componentId: 'aui-99999' })` is called
- **THEN** it returns `false`, throws nothing and the overlay is hidden

### Requirement: Overlay follows scroll and resize
While visible, the overlay SHALL reposition on `scroll` (capture, passive) and `resize`, at most once per animation frame. These listeners SHALL be removed when the overlay is hidden.

#### Scenario: Scroll listeners only while visible
- **WHEN** a unit test shows then hides the overlay
- **THEN** a capture, passive `scroll` listener and a `resize` listener on `window` were added once and removed once

### Requirement: Picker catcher isolates the page
`startPicker()` SHALL add a transparent full-viewport catcher with `pointer-events:auto` and `cursor:crosshair` in the overlay's shadow root, so page listeners never get the pointer events. It SHALL stop the propagation of `pointerdown`, `mousedown`, `pointerup`, `mouseup` and `click`, so bubbling listeners on `document` and `window` do not run while picking. It SHALL also cancel the default action of `mousedown`, so the focused page element keeps focus and no `blur` or `focusout` fires.

#### Scenario: App click handler does not run
- **WHEN** a Playwright test calls `startPicker()` and clicks a `<button>` inside the fixture `counter` component
- **THEN** the button's own click handler did not run

#### Scenario: Document press listeners do not run [unit]
- **WHEN** a unit test adds bubbling `pointerdown`, `mousedown`, `mouseup` and `click` listeners on `document`, calls `startPicker()` and dispatches those events on the catcher
- **THEN** none of the document listeners ran, and the click still emitted `picked` for the component under the pointer

#### Scenario: Dropdown stays open while picking [e2e]
- **WHEN** a Playwright test adds a `document` `mousedown` listener that records a call, calls `startPicker()` and clicks inside the fixture `counter` component
- **THEN** the listener recorded no call and a `picked` event with the `counter` id is emitted

#### Scenario: Focus stays on the page element [unit, e2e]
- **WHEN** a page element has focus, `startPicker()` runs and the user presses on the catcher
- **THEN** the `mousedown` is default-prevented and the element keeps focus after the pick

### Requirement: Picker wheel scrolls what is under the pointer
The wheel over the catcher SHALL scroll the first scrollable ancestor of the element under the pointer in the wheel's direction, or the window when there is none. `<body>` counts as scrollable only when `<html>` does not have `overflow: visible` in that direction; otherwise body's overflow belongs to the viewport and the window scrolls.

#### Scenario: Wheel scrolls the panel under the pointer [unit]
- **WHEN** `elementsFromPoint` returns an element inside a `div` with `overflow-y:auto` whose content is taller than it, and a wheel event with `deltaY: 100` reaches the catcher
- **THEN** that `div`'s `scrollBy(0, 100)` is called and `window.scrollBy` is not

#### Scenario: Wheel scrolls the window otherwise [unit]
- **WHEN** no ancestor of the element under the pointer can scroll and a wheel event with `deltaY: 100` reaches the catcher
- **THEN** `window.scrollBy(0, 100)` is called

#### Scenario: Body that hands its overflow to the viewport [unit]
- **WHEN** the element under the pointer is `<body>` with `overflow-y:auto` and content taller than it, `<html>` is `overflow-y:visible`, and a wheel event with `deltaY: 100` reaches the catcher
- **THEN** `window.scrollBy(0, 100)` is called and `body.scrollBy` is not

#### Scenario: App-shell body scroller [unit]
- **WHEN** the same body sits under an `<html>` with `overflow-y:hidden`
- **THEN** `body.scrollBy(0, 100)` is called and `window.scrollBy` is not

### Requirement: Picker targets the nearest component
On pointer move the picker SHALL hit-test with `document.elementsFromPoint`, skip the overlay host, walk up through `$au` refs and shadow hosts to the nearest component, then descend into its template controllers (`if`, `repeat`, `promise`, ...) whose active view holds the hit node and take the innermost one, so the pick matches a tree row; highlight that component with the same overlay.

#### Scenario: Nearest component under the pointer
- **WHEN** a unit test with stubbed `elementsFromPoint` returning a plain `<a>` inside a component host moves the pointer over the catcher
- **THEN** the overlay shows that component's name, not the `<a>`

### Requirement: Picker hover events
Whenever the component under the picker's pointer changes, the picker SHALL push `emit('picker-hover', { componentId })`, with `null` when the pointer is over no component; each `startPicker()` starts a fresh comparison.

#### Scenario: Pointer leaves components
- **WHEN** the picker is on and the pointer moves from a component to an area with no component
- **THEN** `picker-hover` is emitted once with `componentId: null`

### Requirement: Picker click and cancel
On click the picker SHALL record the picked `componentId`, call the injected push `emit('picked', { componentId, shift })`, where `shift` says whether Shift was held, and stop. Escape (a capture `keydown` listener on `window`, registered only while picking) and `stopPicker()` SHALL stop without recording a pick. Stopping SHALL remove the catcher, the key listener and the box. `getPickedComponentId()` SHALL return the last picked id once and then `null`.

#### Scenario: Click picks the nearest component
- **WHEN** a Playwright test calls `startPicker()` and clicks inside the fixture `counter` component
- **THEN** a `picked` event with the `counter` id is emitted (or `getPickedComponentId()` returns it once) and the catcher is removed

#### Scenario: Escape cancels
- **WHEN** a Playwright test calls `startPicker()` and presses Escape on the page
- **THEN** no `picked` event is emitted, `getPickedComponentId()` returns `null`, and `au-devtools-overlay` is hidden

#### Scenario: Escape tells the UI the picker stopped
- **WHEN** the UI picker is active and Escape is pressed on the page
- **THEN** the picker stops, a `picker-cancelled` event with an empty payload is emitted, and the UI un-presses its pick button

#### Scenario: stopPicker hides everything
- **WHEN** `stopPicker()` is called while picking
- **THEN** the catcher is gone, `au-devtools-overlay` has no bounding box, and pointer events reach the page again

### Requirement: Component host lookup
The hook SHALL expose `getComponentHost(id)` returning the component's host element. For containerless components, template controllers and synthetic views it SHALL return the first element node in `controller.nodes`, falling back to the `controller.location` comment. It SHALL return `null` for unknown or detached ids and use only public controller members.

#### Scenario: Host for a containerless component
- **WHEN** `getComponentHost(id)` is called for the fixture containerless component
- **THEN** it returns the first element rendered by that component

#### Scenario: Unknown id for host
- **WHEN** `getComponentHost` is called with an id that is not registered
- **THEN** it returns `null` and does not throw

### Requirement: Component type lookup
The hook SHALL expose `getComponentType(id)` returning `controller.definition.Type` for Aurelia 2 components, the class from "Aurelia 1 component class" (component-source-navigation) for Aurelia 1 components, and `null` for unknown or detached ids.

#### Scenario: Type is the view-model class
- **WHEN** `getComponentType(id)` is called for a v2 component in a unit test with a fake controller
- **THEN** it returns the same function object as `controller.definition.Type`

#### Scenario: Unknown id for type
- **WHEN** `getComponentType` is called with an id that is not registered
- **THEN** it returns `null` and does not throw

### Requirement: Aurelia 1 components without a host element
On Aurelia 1 the picker and the lookup of the Elements pane SHALL find a component without an element of its own by the nodes it rendered: a containerless one, a routed page and the page of a router layout, also when its nodes stand in the slot of another component.

#### Scenario: v1 component without a host [unit]
- **WHEN** `v1Places` gets a containerless component, one whose nodes stand in the slot of another component, and a page projected into a layout
- **THEN** each node of theirs gives that component, and nodes outside give nothing

#### Scenario: v1 pick without a host [e2e]
- **WHEN** the user picks the text of `plain-note` in an open dialog, or the heading of a page in a layout
- **THEN** `plain-note` and `framed-page` are selected, and the Elements pane finds the same components

### Requirement: Aurelia 1 custom elements
For Aurelia 1 the hook SHALL support highlight and host lookup for every v1 tree row, by the id `getInstanceId(controller)` the v1 tree reports. The host SHALL be `controller.container.element` (for the root, the app host registered when the tree reads it). A containerless element SHALL use a Range over its view's nodes, and `getComponentHost` SHALL return the first element in it. The picker walks up to the first element with `el.au.controller`.

#### Scenario: v1 containerless range
- **WHEN** a unit test highlights a fake v1 controller whose container element is a comment anchor and whose view spans a text node and a `<p>`
- **THEN** the Range starts before the text node and ends after the `<p>`, the label reads `plain-note` and `containerless`, and `getComponentHost` returns the `<p>`

#### Scenario: v1 custom attribute
- **WHEN** a unit test highlights a fake v1 attribute controller whose container element is a `<div>`
- **THEN** the overlay uses the `<div>` rect, the label reads `highlight (attr)` and `getComponentHost` returns the `<div>`

#### Scenario: v1 rect and host
- **WHEN** a unit test registers a happy-dom element with a fake `el.au.controller`, gets its id, stubs `el.getBoundingClientRect` to 5/6/70/80 and calls `highlight({ componentId })` and `getComponentHost(componentId)`
- **THEN** the overlay host's inline `left`, `top`, `width`, `height` are `5px`, `6px`, `70px`, `80px` and `getComponentHost` returns `el`

#### Scenario: v1 tree id resolves before any pick
- **WHEN** a unit test has a happy-dom element with a fake `el.au.controller`, calls `getComponentTreeV2()` and takes the v1 row's id, without starting the picker
- **THEN** `getComponentHost(id)` returns `el`

#### Scenario: v1 hit test
- **WHEN** a unit test with stubbed `elementsFromPoint` returning a `<span>` inside an element with a fake `au.controller` moves the pointer and clicks the catcher
- **THEN** the injected `emit` is called with `'picked'` and `{ componentId }` equal to `getInstanceId(el.au.controller)`

#### Scenario: v1 type
- **WHEN** `getComponentType(id)` is called for the id of a v1 controller whose `behavior.target` is `Counter`
- **THEN** it returns `Counter`

### Requirement: Aurelia 1 template controller outline
For an Aurelia 1 template controller the overlay rect SHALL come from a `Range` spanning its first view's `firstChild` to its last view's `lastChild`; with no view there SHALL be no outline.

#### Scenario: v1 repeat [unit]
- **WHEN** a unit test highlights a fake v1 `repeat` controller with two views whose nodes are `<user-card>` elements and `Range.prototype.getBoundingClientRect` is stubbed
- **THEN** the Range starts before the first view's first node and ends after the second view's last node

#### Scenario: v1 if without a view [unit]
- **WHEN** a unit test highlights a fake v1 `if` controller with no view
- **THEN** no outline is drawn

### Requirement: Box for an element value
The hook SHALL draw the overlay box for an element value by its debug value id, with the label `tag#id`, else `tag.firstClass`, else `tag`, and SHALL clear the overlay and answer false for a non-element, a detached node, an unknown id or null.

#### Scenario: Element id [unit]
- **WHEN** `highlightValue` is called with the id of a connected `<div id="panel">`
- **THEN** one box covers it with the label `div#panel` and the call answers true

#### Scenario: Text node [unit]
- **WHEN** it is called with the id of a text node
- **THEN** the overlay is cleared and the call answers false

### Requirement: Picker and highlight end when DevTools closes
When the hook receives the DevTools-closed message, it SHALL stop the element picker and remove the highlight overlay from the page.

#### Scenario: Close while picking [unit]
- **WHEN** the picker is active with a highlight shown and the devtools-closed message arrives
- **THEN** the picker listeners are removed and the overlay host is hidden (`display:none`)

### Requirement: Highlight and picker over a modal dialog
Where the page supports popovers, the overlay host SHALL be a manual popover, shown again when the highlighted component changes, so the box is painted above an open modal `<dialog>`. While picking over an open modal dialog, no click SHALL reach the app, and Escape SHALL cancel the picker without closing the dialog. Without `showPopover` the behaviour SHALL be as before. Aurelia 1 and Aurelia 2.

#### Scenario: Pick inside a dialog [e2e]
- **WHEN** the v2 fixture's forms page has its `@aurelia/dialog` modal open, the picker starts and the user clicks the dialog's Close button
- **THEN** `picked` names the dialog's component, the dialog is still open and the host is back under `<html>`

#### Scenario: Escape keeps the dialog [e2e]
- **WHEN** the picker is on over the open modal and Escape is pressed
- **THEN** `picker-cancelled` is emitted and the dialog is still open

#### Scenario: Box above the dialog [e2e]
- **WHEN** a component inside the open modal is highlighted
- **THEN** the overlay host matches `:popover-open` and was shown after the dialog, so its box is painted above it

#### Scenario: No popover support [unit]
- **WHEN** `showPopover` does not exist
- **THEN** highlighting and picking work as before and nothing throws

### Requirement: Overlay host place while picking
While picking, the overlay host SHALL be inside the open modal dialog that takes input, also when that dialog opened after the picker started, and SHALL go back to `document.documentElement` when the picker stops. Without an open modal dialog it SHALL stay under `document.documentElement`. There SHALL never be a second host.

#### Scenario: Dialog opens while picking [unit]
- **WHEN** a modal dialog opens after `startPicker()` and the pointer moves
- **THEN** the same host, with its catcher, is inside that dialog

#### Scenario: Dialog removed while picking [unit]
- **WHEN** the page removes the dialog that holds the host and the pointer moves
- **THEN** there is one overlay host under `<html>` with the catcher, and a click still picks

### Requirement: Outline of a page in an Aurelia 1 layout
The outline of a page that a router layout projected SHALL span the page's nodes in the slots. While none of its nodes stands in a slot it SHALL use the box of `router-view`.

#### Scenario: Page below a header [e2e]
- **WHEN** `framed-page` is highlighted below the title of `shell-layout`
- **THEN** the outline has the top and height of the page, without the title

#### Scenario: No slot [unit]
- **WHEN** no node of the page stands in a slot
- **THEN** the box of `router-view` is used and nothing throws
