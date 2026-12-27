import { webDarkTheme, webLightTheme } from '@fluentui/tokens';

/** Fluent tokens as CSS variables for the page, inlined in the document so that they apply without JavaScript. */
const declarations = (theme: object) =>
  Object.entries(theme)
    .map(([name, value]) => `--${name}:${value}`)
    .join(';');

export const themeCss = `:root{color-scheme:light dark;${declarations(webLightTheme)}}
@media (prefers-color-scheme:dark){:root{${declarations(webDarkTheme)}}}`;
