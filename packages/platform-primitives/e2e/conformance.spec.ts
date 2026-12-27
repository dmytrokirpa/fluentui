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

for (const framework of ['react', 'solid', 'fast', 'html']) {
  test.describe(framework, () => {
    const problems: string[] = [];

    test.beforeEach(async ({ page }) => {
      problems.length = 0;
      page.on('pageerror', error => problems.push(error.message));
      page.on('console', message => {
        if (['error', 'warning'].includes(message.type())) {
          problems.push(message.text());
        }
      });
      await page.goto(`/${framework}.html`);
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
  });
}
