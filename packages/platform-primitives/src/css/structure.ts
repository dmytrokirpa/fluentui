import { menu, popover, tooltip, type PositioningOptions, type Style } from '../core/index';

const positions = [undefined, 'above', 'below', 'before', 'after'] as const;
const alignments = [undefined, 'start', 'center', 'end'] as const;

const attributeSelector = (name: string, value: string | undefined) =>
  value === undefined ? `:not([data-${name}])` : `[data-${name}='${value}']`;

/** `data-position` and `data-align` on surfaces, with the same defaults and result as the options of the primitives. */
function createPositioningRules(): string[] {
  const selectors = new Map<string, string[]>();

  for (const { name, parts } of [popover, menu, tooltip]) {
    for (const position of positions) {
      for (const align of alignments) {
        const options: PositioningOptions = { position, align };
        const { '--surface-offset': _offset, ...style }: Style = parts.surface.style({ id: '', options, state: {} });
        const declarations = Object.entries(style)
          .map(([property, value]) => `${property}: ${value};`)
          .join(' ');
        const selector = `[data-part='${name}-surface']${attributeSelector('position', position)}${attributeSelector(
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
    ...createPositioningRules(),
    // One property for the platform and the polyfill, which can only read custom properties.
    `[data-part='tooltip-trigger'] { interest-delay: var(--interest-delay, normal); }`,
    // `showModal()` makes the page inert, but it can still be scrolled.
    `:root:has(dialog[data-part]:modal) { overflow: hidden; }`,
    // Tabs can't be switched without JavaScript, show all panels instead.
    `@media (scripting: none) { [data-part='tabs-panel'][hidden] { display: block; } }`,
  ].join('\n');
