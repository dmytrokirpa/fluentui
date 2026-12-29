import {
  combobox,
  menu,
  popover,
  tooltip,
  type PositioningOptions,
  type Style,
} from '@fluentui/platform-primitives-core-preview';

const positions = [undefined, 'above', 'below', 'before', 'after'] as const;
const alignments = [undefined, 'start', 'center', 'end'] as const;

const attributeSelector = (name: string, value: string | undefined) =>
  value === undefined ? `:not([data-${name}])` : `[data-${name}='${value}']`;

/** `data-position` and `data-align` on surfaces, with the same defaults and result as the options of the primitives. */
function createPositioningRules(): string[] {
  const selectors = new Map<string, string[]>();

  for (const { name, parts, state } of [popover, menu, tooltip, combobox]) {
    for (const position of positions) {
      for (const align of alignments) {
        const options: PositioningOptions = { position, align };
        const { '--surface-offset': _offset, ...style }: Style = parts.surface.style({
          id: '',
          options,
          state: (state?.({}) ?? {}) as never,
        });
        const declarations = Object.entries(style)
          .map(([property, value]) => `${property}: ${value};`)
          .join(' ');
        const selector = `[data-part~='${name}-surface']${attributeSelector('position', position)}${attributeSelector(
          'align',
          align,
        )}`;
        selectors.set(declarations, [...(selectors.get(declarations) ?? []), selector]);
      }
    }
  }

  return Array.from(selectors, ([declarations, list]) => `${list.join(',\n')} { ${declarations} }`);
}

/**
 * CSS that is part of the behavior, not of the look. It is generated from the primitives, so that surfaces in plain HTML
 * are placed like the ones rendered by a framework, which set these declarations inline.
 */
export const createStructureCss = (): string =>
  [
    // Not inherited, a nested surface has an offset of its own.
    `@property --surface-offset { syntax: '<length>'; inherits: false; initial-value: 0px; }`,
    // The same as the initial value, which WebKit does not apply within `@position-try`.
    `:where([data-part*='-surface']) { --surface-offset: 0px; }`,
    ...createPositioningRules(),
    // Fills the space next to the anchor, but is not used if that would leave nothing to scroll in.
    `@position-try --shrink { max-height: calc(100% - var(--surface-offset)); min-height: 5rem; }`,
    // One property for the platform and the polyfill, which can only read custom properties.
    `[data-part~='tooltip-trigger'] { interest-delay: var(--interest-delay, normal); }`,
    // `showModal()` makes the page inert, but it can still be scrolled.
    `:root:has(dialog[data-part]:modal) { overflow: hidden; }`,
    // Surfaces with an exit transition are still displayed after they were closed.
    `[data-part*='-surface']:not(:popover-open, [open]) { pointer-events: none; }`,
    // Without JavaScript tabs can't be switched, show all panels instead. A combobox is a text field.
    `@media (scripting: none) {
      [data-part~='tabs-panel'][hidden] { display: block; }
      [data-part~='combobox-trigger'] { display: none; }
    }`,
  ].join('\n');
