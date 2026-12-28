import { expect, test } from '@playwright/test';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { definePrimitive } from '@fluentui/platform-primitives-core-preview';
import { createParts } from '../src/react/index';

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

test('a primitive defined outside of the package, rendered with a custom element type', async ({ page }) => {
  const { Root, Group } = createParts(toolbar);
  await page.setContent(
    renderToStaticMarkup(
      React.createElement(
        Root,
        { vertical: true },
        React.createElement(
          Group,
          { as: 'section', className: 'custom' },
          React.createElement('button', null, 'Bold'),
          React.createElement('button', null, 'Italic'),
        ),
      ),
    ),
  );

  await expect(page.locator('section.custom')).toHaveAttribute('data-part', 'toolbar-group');
  await page.getByRole('button', { name: 'Bold' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', { name: 'Bold' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('button', { name: 'Italic' })).toBeFocused();
});
