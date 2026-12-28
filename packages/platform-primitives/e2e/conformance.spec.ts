import { expect, test, type Locator, type Page } from '@playwright/test';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const surface = (page: Page, text: string) => page.locator('[data-part$="-surface"]', { hasText: text });
const box = async (locator: Locator) => (await locator.boundingBox())!;

/** Properties computed by the browser for assistive technology. */
async function accessibleProperties(page: Page, locator: Locator) {
  const session = await page.context().newCDPSession(page);
  await locator.evaluate(element => element.setAttribute('data-ax', ''));
  const { root } = await session.send('DOM.getDocument');
  const { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-ax]' });
  const { nodes } = await session.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
  await locator.evaluate(element => element.removeAttribute('data-ax'));
  const [node] = nodes;
  return {
    name: node.name?.value,
    description: node.description?.value,
    ...Object.fromEntries((node.properties ?? []).map(property => [property.name, property.value.value])),
  };
}

// React and Solid pages are hydrated, unless they are rendered by the client.
for (const variant of ['react', 'solid', 'react?client', 'solid?client', 'fast', 'html']) {
  const [framework, query = ''] = variant.split('?');
  test.describe(variant, () => {
    const problems: string[] = [];

    test.beforeEach(async ({ page }) => {
      problems.length = 0;
      page.on('pageerror', error => problems.push(error.message));
      page.on('console', message => {
        if (['error', 'warning'].includes(message.type())) {
          problems.push(message.text());
        }
      });
      await page.goto(`/${framework}.html?${query}`);
      await page.locator('html[data-ready]').waitFor();
    });

    // Includes hydration mismatches and unknown attribute warnings.
    test.afterEach(() => expect(problems).toEqual([]));

    test('popover: toggles, is anchored to the trigger and light dismisses', async ({ page }) => {
      const trigger = button(page, 'Popover');
      const content = surface(page, 'Popover content');
      await expect(content).toBeHidden();
      expect(await accessibleProperties(page, trigger)).toMatchObject({ expanded: false });

      await trigger.click();
      await expect(content).toBeVisible();
      await expect(page.locator('output')).toHaveText('popover true');
      expect(await accessibleProperties(page, trigger)).toMatchObject({ expanded: true });

      const [anchor, target] = [await box(trigger), await box(content)];
      expect(target.y).toBeCloseTo(anchor.y + anchor.height + 8, 0);
      expect(target.x).toBeCloseTo(anchor.x, 0);

      await trigger.click();
      await expect(content).toBeHidden();
      await trigger.click();
      await page.keyboard.press('Escape');
      await expect(content).toBeHidden();
      await trigger.click();
      await button(page, 'Close popover').click();
      await expect(content).toBeHidden();
      await trigger.click();
      await page.mouse.click(1000, 600);
      await expect(content).toBeHidden();
      await expect(page.locator('output')).toHaveText('popover false');
    });

    test('popover: flips when there is no space', async ({ page }) => {
      const trigger = button(page, 'Popover');
      await page.locator('main').evaluate(element => (element.style.paddingTop = '300px'));
      const { y, height } = await box(trigger);
      await page.setViewportSize({ width: 1280, height: Math.round(y + height + 20) });

      await trigger.click();
      const target = await box(surface(page, 'Popover content'));
      expect(target.y + target.height).toBeCloseTo((await box(trigger)).y - 8, 0);
    });

    test('popover: opens programmatically, anchored to its trigger', async ({ page }) => {
      await button(page, 'Open programmatically').click();
      const content = surface(page, 'Controlled content');
      await expect(content).toBeVisible();

      const [anchor, target] = [await box(button(page, 'Controlled')), await box(content)];
      expect(target.y).toBeCloseTo(anchor.y + anchor.height, 0);
      expect(target.x + target.width / 2).toBeCloseTo(anchor.x + anchor.width / 2, 0);

      await page.keyboard.press('Escape');
      await expect(content).toBeHidden();
      await button(page, 'Open programmatically').click();
      await expect(content).toBeVisible();
    });

    if (framework !== 'html') {
      test('popover: returns focus to its trigger if nothing was focused before', async ({ page }) => {
        const content = surface(page, 'Popover content');
        await content.evaluate((element: HTMLElement) => element.showPopover());
        await button(page, 'Close popover').focus();
        await page.keyboard.press('Escape');
        await expect(content).toBeHidden();
        await expect(button(page, 'Popover')).toBeFocused();

        // Focus that the user moved elsewhere stays there.
        await content.evaluate((element: HTMLElement) => element.showPopover());
        await button(page, 'Close popover').focus();
        await button(page, 'Controlled').click();
        await expect(content).toBeHidden();
        await expect(button(page, 'Controlled')).toBeFocused();
      });
    }

    if (framework === 'react' || framework === 'solid') {
      test('popover: controlled state can refuse to open', async ({ page }) => {
        const content = surface(page, 'Controlled content');
        await button(page, 'Controlled').click();
        await expect(content).toBeHidden();

        await button(page, 'Unlock').click();
        await button(page, 'Controlled').click();
        await expect(content).toBeVisible();
        await button(page, 'Controlled').click();
        await expect(content).toBeHidden();
      });
    }

    test('dialog: is modal, labelled, and restores focus', async ({ page }) => {
      const trigger = button(page, 'Dialog');
      const dialog = page.getByRole('dialog', { name: 'Delete file?' });

      await trigger.click();
      await expect(dialog).toBeVisible();
      await expect(dialog).toHaveAccessibleDescription('This cannot be undone.');
      expect(await dialog.evaluate(element => element.matches(':modal'))).toBe(true);
      await expect(button(page, 'Cancel')).toBeFocused();
      await expect(page.locator('output')).toHaveText('dialog true');

      await button(page, 'Cancel').click();
      await expect(dialog).toBeHidden();
      await expect(trigger).toBeFocused();
      await expect(page.locator('output')).toHaveText('dialog false');

      await trigger.click();
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await trigger.click();
      await page.mouse.click(5, 5);
      await expect(dialog).toBeHidden();
    });

    test('dialog: the page behind it does not scroll', async ({ page }) => {
      const scrollPosition = () => page.evaluate(() => document.documentElement.scrollTop);
      await page.locator('main').evaluate(element => (element.style.height = '3000px'));
      await button(page, 'Dialog').click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.mouse.wheel(0, 200);
      await page.waitForTimeout(100);
      expect(await scrollPosition()).toBe(0);

      await page.keyboard.press('Escape');
      await page.mouse.wheel(0, 200);
      await expect.poll(scrollPosition).toBeGreaterThan(0);
    });

    test('tooltip: shows on hover and focus and describes the trigger', async ({ page }) => {
      const trigger = button(page, 'Tooltip');
      const tooltip = page.getByRole('tooltip');
      await expect(trigger).toHaveAccessibleDescription('Tooltip content');

      await trigger.hover();
      await expect(tooltip).toBeVisible();
      const [anchor, target] = [await box(trigger), await box(tooltip)];
      expect(target.x + target.width / 2).toBeCloseTo(anchor.x + anchor.width / 2, 0);
      await page.mouse.move(1000, 600);
      await expect(tooltip).toBeHidden();

      await button(page, 'Dialog').focus();
      await page.keyboard.press('Tab');
      await expect(trigger).toBeFocused();
      await expect(tooltip).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(tooltip).toBeHidden();
    });

    test('menu: keyboard interaction', async ({ page }) => {
      const trigger = button(page, 'Menu');
      const menu = page.getByRole('menu', { name: 'Menu' });
      const item = (name: string) => page.getByRole('menuitem', { name });

      await trigger.focus();
      await page.keyboard.press('ArrowDown');
      await expect(menu).toBeVisible();
      await expect(item('Cut')).toBeFocused();
      await page.keyboard.press('ArrowDown');
      await expect(item('Copy')).toBeFocused();
      await page.keyboard.press('End');
      await expect(item('Paste')).toBeFocused();

      await page.keyboard.press('Enter');
      await expect(menu).toBeHidden();
      await expect(trigger).toBeFocused();
      await expect(page.locator('output')).toHaveText('paste');

      await page.keyboard.press('ArrowUp');
      await expect(item('Paste')).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(menu).toBeHidden();
      await expect(trigger).toBeFocused();

      await page.keyboard.press('Enter');
      await expect(item('Cut')).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(menu).toBeHidden();
      await expect(page.getByRole('tab', { selected: true })).toBeFocused();
    });

    test('menu: activating an item with the mouse', async ({ page }) => {
      await button(page, 'Menu').click();
      await page.getByRole('menuitem', { name: 'Copy' }).click();
      await expect(page.getByRole('menu')).toBeHidden();
      await expect(page.locator('output')).toHaveText('copy');
    });

    test('tabs: roving focus and selection', async ({ page }) => {
      const tab = (name: string) => page.getByRole('tab', { name });
      await expect(page.getByRole('tabpanel')).toHaveText('Panel two');
      await expect(page.getByRole('tabpanel')).toHaveAccessibleName('Two');

      await button(page, 'Menu').focus();
      await page.keyboard.press('Tab');
      await expect(tab('Two')).toBeFocused();
      await page.keyboard.press('ArrowRight');
      await expect(tab('Three')).toBeFocused();
      await expect(tab('Three')).toHaveAttribute('aria-selected', 'true');
      await expect(tab('Two')).toHaveAttribute('aria-selected', 'false');
      await expect(page.getByRole('tabpanel')).toHaveText('Panel three');
      await expect(page.locator('output')).toHaveText('tab three');

      await page.keyboard.press('Tab');
      await expect(page.getByRole('tabpanel')).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(tab('Three')).toBeFocused();

      await tab('One').click();
      await expect(page.getByRole('tabpanel')).toHaveText('Panel one');
    });

    test('combobox: filters and selects with the keyboard', async ({ page }) => {
      const input = page.getByRole('combobox', { name: 'Food' });
      const option = page.getByRole('option');
      await expect(input).toHaveValue('Banana');
      expect(await accessibleProperties(page, input)).toMatchObject({ expanded: false, autocomplete: 'list' });

      await input.focus();
      await expect(page.getByRole('listbox')).toBeHidden();
      await page.keyboard.press('ArrowDown');
      await expect(page.getByRole('listbox', { name: 'Foods' })).toBeVisible();
      await expect(option).toHaveCount(6);
      await expect(page.getByRole('option', { selected: true })).toHaveText('Banana');
      await expect(input).toBeFocused();
      await expect(input).toHaveAttribute('aria-expanded', 'true');

      const active = page.locator('[data-active]');
      const expectActive = async (text: string) => {
        await expect(active).toHaveText(text);
        await expect(input).toHaveAttribute('aria-activedescendant', (await active.getAttribute('id'))!);
        // Resolves the reference.
        const properties = await accessibleProperties(page, input);
        expect(properties).toHaveProperty('activedescendant');
      };
      await expectActive('Banana');
      // Skips the disabled option.
      await page.keyboard.press('ArrowDown');
      await expectActive('Crème brûlée');
      await page.keyboard.press('PageDown');
      await expectActive('Pineapple');

      await input.fill('app');
      await expect(option).toHaveText(['Apple', 'Pineapple']);
      await expectActive('Apple');
      await page.keyboard.press('ArrowDown');
      await expectActive('Pineapple');
      await page.keyboard.press('Enter');
      await expect(page.getByRole('listbox')).toBeHidden();
      await expect(input).toHaveValue('Pineapple');
      await expect(input).not.toHaveAttribute('aria-activedescendant');
      // Selecting does not submit the form.
      await expect(page.locator('output')).toHaveText('food pineapple');

      await page.keyboard.press('Enter');
      await expect(page.locator('output')).toHaveText('food=pineapple');

      // All options are available again. Diacritics are ignored.
      await page.keyboard.press('Alt+ArrowDown');
      await expect(option).toHaveCount(6);
      await input.fill('creme b');
      await page.keyboard.press('Tab');
      await expect(input).toHaveValue('Crème brûlée');
      await expect(button(page, 'Submit')).toBeFocused();
    });

    test('combobox: reverts or clears text that matches no option', async ({ page }) => {
      const input = page.getByRole('combobox', { name: 'Food' });
      const value = page.locator('input[name="food"]');

      await input.fill('xyz');
      await expect(page.getByRole('option')).toHaveCount(0);
      await expect(page.getByRole('status').filter({ hasText: 'No results' })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('status').filter({ hasText: 'No results' })).toBeHidden();
      await expect(input).toBeFocused();
      await button(page, 'Submit').focus();
      await expect(input).toHaveValue('Banana');
      await expect(value).toHaveValue('banana');
      await expect(page.locator('output')).toHaveText('none');

      await input.fill('');
      await button(page, 'Submit').focus();
      await expect(input).toHaveValue('');
      await expect(value).toHaveValue('');
      const foods = page.locator('[data-part="combobox-listbox"]').first();
      await expect(foods.locator('[aria-selected="true"]')).toHaveCount(0);

      await input.fill('mango');
      await page.keyboard.press('Escape');
      await page.keyboard.press('Enter');
      await expect(value).toHaveValue('mango');
      await expect(input).toHaveValue('Mango');

      await button(page, 'Reset').click();
      await expect(input).toHaveValue('Banana');
      await expect(value).toHaveValue('banana');
      await button(page, 'Submit').click();
      await expect(page.locator('output')).toHaveText('food=banana');
    });

    test('combobox: is anchored to the control and works with the mouse', async ({ page }) => {
      const input = page.getByRole('combobox', { name: 'Food' });
      const control = page.locator('[data-part="combobox-control"]').first();
      const trigger = control.locator('[data-part="combobox-trigger"]');
      const content = page.locator('[data-part="combobox-surface"]').first();

      await trigger.click();
      await expect(content).toBeVisible();
      await expect(input).toBeFocused();
      const [anchor, target] = [await box(control), await box(content)];
      expect(target.y).toBeCloseTo(anchor.y + anchor.height, 0);
      expect(target.x).toBeCloseTo(anchor.x, 0);
      expect(target.width).toBeGreaterThanOrEqual(anchor.width - 1);

      await trigger.click();
      await expect(content).toBeHidden();
      await input.click();
      await expect(content).toBeVisible();
      await input.click();
      await expect(content).toBeHidden();
      await input.click();

      await page.getByRole('option', { name: 'Cherry' }).click({ force: true });
      await expect(content).toBeVisible();
      await expect(input).toHaveValue('Banana');
      await page.getByRole('option', { name: 'Mango' }).click();
      await expect(content).toBeHidden();
      await expect(input).toHaveValue('Mango');
      await expect(input).toBeFocused();

      await input.click();
      await page.mouse.click(5, 5);
      await expect(content).toBeHidden();
    });

    test('combobox: the list shrinks to not cover the input', async ({ page }) => {
      const input = page.getByRole('combobox', { name: 'Food' });
      const content = page.locator('[data-part="combobox-surface"]').first();
      const anchor = await box(page.locator('[data-part="combobox-control"]').first());

      // More space below, then more above.
      for (const [height, below] of [
        [Math.round(anchor.y + anchor.height + 100), true],
        [Math.round(anchor.y + anchor.height + 20), false],
      ] as const) {
        await page.setViewportSize({ width: 1280, height });
        // Without enough space above the second case has no solution.
        await page.locator('main').evaluate(main => (main.style.paddingBlock = '150px 1000px'));
        await input.evaluate((element, top) => {
          element.scrollIntoView({ block: 'start' });
          window.scrollBy(0, -top);
        }, anchor.y);
        await input.click();
        await expect(content).toBeVisible();
        const [control, list] = [await box(page.locator('[data-part="combobox-control"]').first()), await box(content)];
        const message = JSON.stringify({ height, control, list });
        expect(list.height, message).toBeGreaterThanOrEqual(80);
        expect(list.y >= control.y + control.height - 1, message).toBe(below);
        expect(list.y + list.height <= control.y + 1, message).toBe(!below);
        expect(list.y, message).toBeGreaterThanOrEqual(0);
        expect(list.y + list.height, message).toBeLessThanOrEqual(height);
        await page.keyboard.press('Escape');
        await expect(content).toBeHidden();
      }
    });

    test('surfaces ignore clicks while they fade out', async ({ page }) => {
      const input = page.getByRole('combobox', { name: 'Food' });
      await input.click();
      await expect(page.locator('[data-part="combobox-surface"]').first()).toHaveCSS('opacity', '1');
      const { x, y } = await box(page.getByRole('option', { name: 'Mango' }));
      await page.keyboard.press('Escape');
      await page.mouse.click(x + 5, y + 5);
      await expect(input).toHaveValue('Banana');
    });

    if (framework === 'react' || framework === 'solid') {
      test('combobox: controlled value and free text', async ({ page }) => {
        const input = page.getByRole('combobox', { name: 'City' });
        await expect(input).toHaveValue('Oslo');

        // Vetoed by the page.
        await input.click();
        await page.getByRole('option', { name: 'Paris' }).click();
        await expect(input).toHaveValue('Oslo');

        await input.fill('Lima');
        await expect(input).toHaveValue('Lima');
        await page.keyboard.press('Tab');
        await expect(input).toHaveValue('Lima');
        await input.click();
        await expect(page.getByRole('option', { selected: true })).toHaveCount(0);
        await page.getByRole('option', { name: 'Oslo' }).click();
        await expect(input).toHaveValue('Oslo');
      });
    }
  });
}
