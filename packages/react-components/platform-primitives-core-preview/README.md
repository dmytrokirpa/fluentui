# @fluentui/platform-primitives-core-preview

Behavior and markup of UI primitives built on web platform features: the Popover API, `<dialog>`, invoker commands,
interest invokers, CSS anchor positioning and `focusgroup`. It has no dependency on a framework.

- `@fluentui/platform-primitives` (a private prototype) renders the primitives with React, Solid, FAST and plain HTML.
- `@fluentui/react-headless-components-preview` runs its overlays (Popover, Dialog, Menu, Tooltip and others) on
  `createInstance`.

The package is a dependency of these packages. It is not meant to be used directly yet: its API can change in any minor
version.

It is released together with `@fluentui/react-headless-components-preview`, by the pipeline of the packages tagged
`react-headless`.
