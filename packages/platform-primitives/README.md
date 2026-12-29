# @fluentui/platform-primitives

One core of UI primitives for React, Solid, FAST Web Components and plain HTML, built on what browsers ship today.

> [!WARNING]
> This is a private prototype. It is not published, has no build, and its API will change.

The idea follows [UI SDK](https://ui-sdk.dev): define a primitive once, render it with any framework. The difference is
who does the work. UI SDK implements roving focus, dismissal and hover intent in JavaScript. Here **the browser owns the
interaction and its state**, and a primitive is mostly a function from options to HTML attributes:

| Behavior                                                     | Provided by                                                 |
| ------------------------------------------------------------ | ----------------------------------------------------------- |
| Opening and closing, `aria-expanded`                         | Invoker commands (`commandfor`, `command`)                  |
| Top layer, light dismiss, Escape, focus restoration          | Popover API                                                 |
| Modality, inert page, focus containment                      | `<dialog>`, `closedby`                                      |
| Hover, focus and long press with delays                      | Interest invokers (`interestfor`, `interest-delay`)         |
| Placement, flipping, RTL                                     | CSS anchor positioning, with the invoker as implicit anchor |
| Arrow keys, Home/End, a single tab stop                      | `focusgroup`                                                |
| Tab selection, closing a menu on Tab, controlled `open`      | This package, because the platform has no answer            |
| Filtering, active option and value of a combobox             | This package. The popup itself is a popover                 |
| Values, keyboard, submission and validation of form controls | Native form controls, constraint validation                 |
| Showing validation errors in the page                        | This package, browsers only have bubbles                    |

This has consequences that are covered by the tests:

- Server-rendered popovers, dialogs, tooltips and menus **work before hydration, and without JavaScript**.
- Opening a surface does not re-render anything. Style it with `:popover-open` and `[open]`.
- Neither does moving through a combobox or filtering it: the React adapter writes attributes that depend on state to the
  elements. Parts are only rendered for text, for other attributes, and if `as` is a component.
- Adapters are thin, so all frameworks behave the same. They share one test suite and can share one stylesheet, as every
  part has a `data-part` attribute, e.g. `popover-surface`.

## Structure

| Entry point        | What it is                                                                                |
| ------------------ | ----------------------------------------------------------------------------------------- |
| `/react`, `/solid` | Components that render the parts of a primitive                                           |
| `/fast`            | Custom elements that add the attributes to the native elements inside of them             |
| `/html`            | Event delegation for hand-written markup, only used by menus, tabs, comboboxes and fields |
| `/structure`       | CSS that is part of the behavior, generated from the core                                 |
| `/fluent.css`      | Optional Fluent look, the same file for all targets                                       |
| `/polyfills`       | See [browser support](#browser-support)                                                   |

The primitives themselves are in `@fluentui/platform-primitives-core-preview`: attributes, CSS declarations and the few event
handlers, without a framework or DOM setup. `Popover` of `@fluentui/react-headless-components-preview` runs on it too.

Behavior is fixed or added once, in the core, and the same tests run against every target. A rule that keeps this
possible: the core only describes attributes, styles and handlers, it never creates elements or decides when to render.

Add the string returned by `createStructureCss()` from `/structure` to the page with every target. It places surfaces in
plain HTML, stops the page behind a dialog from scrolling, shows all tab panels if JavaScript is disabled, and
makes surfaces ignore clicks during an exit transition.

## Usage

Included are `popover`, `dialog`, `tooltip`, `menu`, `tabs` and [`combobox`](#combobox),
[`field` and `radio`](#form-controls). The React and Solid components have the same API:

```tsx
import { Popover, PopoverTrigger, PopoverSurface, PopoverClose } from '@fluentui/platform-primitives/react'; // or /solid

<Popover position="below" align="start" offset={8} onOpenChange={(event, data) => console.log(data.open)}>
  <PopoverTrigger as={Button}>Open</PopoverTrigger>
  <PopoverSurface aria-label="Details">
    Content <PopoverClose>Close</PopoverClose>
  </PopoverSurface>
</Popover>;
```

FAST elements enhance native elements in the light DOM, which keeps id references intact when they are used within the
shadow template of another element. `popover` and `hidden` avoid a flash of content before the element is defined:

```html
<platform-popover position="below" align="start" offset="8">
  <button data-part="popover-trigger">Open</button>
  <div data-part="popover-surface" popover aria-label="Details">
    Content <button data-part="popover-close">Close</button>
  </div>
</platform-popover>

<script type="module">
  import { defineAll } from '@fluentui/platform-primitives/fast';
  await defineAll();
  document.querySelector('platform-popover').addEventListener('openchange', event => console.log(event.detail.open));
</script>
```

### HTML, CSS and optional JavaScript

`yarn nx run platform-primitives:build-html` writes files for pages without a bundler to `dist/html`. `platform.css`
(3.1 kB gzipped) contains the structure, the look and the tokens it uses:

```html
<link rel="stylesheet" href="platform.css" />

<button type="button" data-part="popover-trigger" command="toggle-popover" commandfor="details">Open</button>
<div
  id="details"
  data-part="popover-surface"
  data-position="below"
  data-align="start"
  style="--surface-offset: 8px"
  popover
  role="group"
  aria-label="Details"
>
  Content
  <button type="button" data-part="popover-close" command="hide-popover" commandfor="details">Close</button>
</div>
```

The markup is what the core would render, `playground/html.html` has an example of each primitive. Ids and all other
attributes belong to the author. Use the events of the platform, such as `toggle`.

`<script type="module" src="platform.js"></script>` (6.6 kB gzipped) is optional. There is nothing to initialize, and
content may be added at any time:

|                          | CSS only                                                          | With `platform.js`                          |
| ------------------------ | ----------------------------------------------------------------- | ------------------------------------------- |
| Popover, dialog, tooltip | Complete                                                          | Adds polyfills where they are needed        |
| Menu                     | Opens, closes, arrow keys. Stays open when Tab moves focus out    | Complete, arrow keys on the trigger open it |
| Form controls            | Complete, errors are shown in a bubble                            | Errors are shown in the page                |
| Combobox                 | A text field                                                      | Complete, fires `valuechange`               |
| Tabs                     | Don't switch. All panels are shown if the browser has scripts off | Complete, fires `valuechange`               |

"CSS only" is limited to browsers with native support, see [browser support](#browser-support). With a bundler, call
`install(document)` from `/html` instead. It also accepts a shadow root.

### Combobox

A text field with suggestions, for a single value:

```tsx
<Combobox defaultValue="mango" onValueChange={(event, data) => console.log(data.value)}>
  <ComboboxControl>
    <ComboboxInput aria-label="Food" defaultValue="Mango" />
    <ComboboxTrigger>▾</ComboboxTrigger>
  </ComboboxControl>
  <ComboboxSurface>
    <ComboboxListbox aria-label="Foods">
      <ComboboxOption value="apple">Apple</ComboboxOption>
      <ComboboxOption value="mango">Mango</ComboboxOption>
    </ComboboxListbox>
    <ComboboxEmpty>No results</ComboboxEmpty>
  </ComboboxSurface>
  <ComboboxField name="food" />
</Combobox>
```

- Focus stays in the input. Its text belongs to the browser and is not an option of the primitive, so typing never waits
  for a framework. Listen to `input` events to read it. `defaultValue` on the input only matters for the markup from the
  server, later it is derived from the selected option.
- Options are matched by their text, or `data-label` if it is set, ignoring case and diacritics. `filter` is `contains`
  (default), `starts-with` or `none`, for options that you filter or load yourself.
- Text that matches no option is reverted on blur. `freeform` accepts it as the value.
- `ComboboxField` submits the value with a form, and `reset` restores the first one.
- The list flips to the other side of the input, and shrinks if it fits on neither, instead of covering it.
- Its input fires `change` when an option is selected, like a native control.
- In plain HTML the options are `data-filter` and `data-freeform` on the control, which contains all other parts.

### Form controls

A `Field` connects a label, a hint and an error message with one native control: `FieldInput`, `FieldTextarea`,
`FieldSelect`, `Checkbox` or `Switch`. A `RadioGroup` does the same for a group of native radio buttons.

```tsx
<Field error={serverError}>
  <FieldLabel>Email</FieldLabel>
  <FieldInput type="email" name="email" required />
  <FieldHint>We never share it</FieldHint>
  <FieldMessage>
    <FieldError match="valueMissing">Enter your email</FieldError>
    <FieldError />
  </FieldMessage>
</Field>

<RadioGroup name="size" required>
  <RadioFieldset>
    <RadioLegend>Size</RadioLegend>
    <RadioLabel><Radio value="s" /> Small</RadioLabel>
    <RadioLabel><Radio value="l" /> Large</RadioLabel>
    <RadioMessage />
  </RadioFieldset>
</RadioGroup>
```

- Values are not part of `Field`. Use what the framework offers for native controls: `defaultValue`, `checked`,
  `onChange`, `FormData`, `ref`.
- Constraints are the attributes of HTML, e.g. `required`, `pattern` or `maxLength`. Use `setCustomValidity` for others.
- Errors appear when the form is submitted, or when a changed control is left, and disappear once they are corrected.
  Submitting an invalid form focuses the first control with an error.
- An empty `FieldMessage` or `FieldError` shows the message of the browser in the language of the user. `match` is a
  property of [`ValidityState`](https://developer.mozilla.org/docs/Web/API/ValidityState).
- `error` is for errors that only the application knows. It is part of the markup from the server, prevents submitting
  the same value again, and is dismissed when the user changes it. In plain HTML it is `data-error` on the container.
- `Checkbox` has an `indeterminate` prop. In FAST and HTML set the property of the element, HTML has no attribute for it.
- `field-container` is optional in frameworks, but required in plain HTML to know which elements belong together.

### Combining primitives

An element can be a part of several primitives. `data-part` is a list like `class`, select it with `~=`:

```tsx
<Field>
  <FieldLabel>City</FieldLabel>
  <Combobox>
    <ComboboxControl>
      <FieldInput as={ComboboxInput} required /> {/* data-part="field-input combobox-input" */}
    </ComboboxControl>
    …
  </Combobox>
  <FieldMessage />
</Field>
```

### Defining a primitive

```ts
import { definePrimitive } from '@fluentui/platform-primitives-core-preview';
import { createParts } from '@fluentui/platform-primitives/react'; // or /solid, or `createElement` from /fast

const toolbar = definePrimitive<{ vertical?: boolean }>()({
  name: 'toolbar',
  options: { vertical: 'boolean' },
  state: () => ({}),
  parts: {
    group: {
      tag: 'div',
      attrs: ({ options }) => ({ role: 'toolbar', focusgroup: options.vertical ? 'toolbar block' : 'toolbar inline' }),
    },
  },
});

const { Root: Toolbar, Group: ToolbarGroup } = createParts(toolbar);
```

`attrs` has to be pure, it runs on the server and during rendering. Parts can add listeners with `on` for what the
platform does not cover. See `menu.ts` and `tabs.ts` in the core.

## Browser support

First version with support, from `@mdn/browser-compat-data` 8.1.14 (December 2026):

| Feature                              | Chrome, Edge | Firefox | Safari |
| ------------------------------------ | ------------ | ------- | ------ |
| Popover API                          | 114          | 125     | 17     |
| `popover="hint"`                     | 151          | 153     | 27.3   |
| Invoker commands                     | 135          | 144     | 26.2   |
| `<dialog closedby>`                  | 134          | 141     | 27.3   |
| Anchor positioning (`position-area`) | 129          | 147     | 26     |
| Interest invokers (tooltip)          | 142          | no      | no     |
| `focusgroup` (menu, tabs)            | 150          | no      | no     |

Popover, dialog, combobox and form controls work in all current browsers. Tooltip, menu and tabs need polyfills in Firefox and Safari. Install
`@microsoft/focusgroup-polyfill`, `interestfor` and `dialog-closedby-polyfill`, and load the ones a browser needs:

```ts
import { loadPolyfills } from '@fluentui/platform-primitives/polyfills';

await loadPolyfills(window);
```

Call it after hydration on server-rendered pages, for example in an effect, because polyfills write attributes to the
document. It also works around the focusgroup polyfill ignoring groups that are hidden at first, such as every menu.

There is no polyfill here for the Popover API, invoker commands and anchor positioning. `getMissingFeatures(window)`
reports if a browser lacks them.

The behavior of all primitives was checked in React, Solid, FAST and HTML in these browsers:

| Browser                     | Polyfills                                | Checked by             |
| --------------------------- | ---------------------------------------- | ---------------------- |
| Chromium 159                | none                                     | `e2e`                  |
| Chromium 159                | focusgroup, native support turned off    | `e2e`                  |
| Firefox 162 (Linux)         | focusgroup, interestfor                  | WebDriver, not in repo |
| WebKitGTK 2.52 (not Safari) | focusgroup, interestfor, dialog-closedby | WebDriver, not in repo |

Safari itself, touch input and screen readers have not been tested with the polyfills.

## Limitations

- Closing can't be vetoed by a controlled `open`, because browsers don't allow it. Cancel the `cancel` event of a dialog
  or use `dismiss="manual"` / `dismiss="none"` instead. Opening can be vetoed.
- Listeners are attached to the elements, so in React `preventDefault()` in an event prop runs too late to stop them.
- `interestfor` only works on buttons and links. Tooltips for other elements are not possible.
- Closed surfaces are always in the document. That is what makes them work without JavaScript, but it adds up on pages
  with many of them, e.g. a menu per table row. Share one surface between several triggers there.
- `checkValidity()` also shows errors and moves the focus, because browsers don't tell it apart from submitting a form.
- There is no group of checkboxes with a shared constraint, such as "at least one". HTML has none either.
- The list of a `<select>` can only be styled in Chromium 135 and Safari 27, other browsers show the one of the system.
- Comboboxes have no multiple selection, groups are only visual, and long lists are not virtualized. Each change of the
  active option renders all options, which took one to two frames for 1000 of them.
- Before hydration a combobox is a text field. What was typed until then is kept, but only matched afterwards.
- Menus have no submenus, checkable items or typeahead yet.
- FAST pages without JavaScript are not interactive, as the attributes are added when the elements are defined.

## Development

```sh
yarn nx run platform-primitives:start  # playground, the same pages for each framework
yarn nx run platform-primitives:e2e
yarn nx run platform-primitives:build-html  # files for pages without a bundler
yarn nx run platform-primitives:type-check
yarn nx run platform-primitives:lint
```
