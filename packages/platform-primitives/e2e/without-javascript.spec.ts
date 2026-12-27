import { expect, test } from '@playwright/test';

// Server rendered markup is interactive before, or without, hydration.
test.use({ javaScriptEnabled: false });

for (const framework of ['react', 'solid', 'html']) {
  test.describe(`${framework} without JavaScript`, () => {
    test.beforeEach(({ page }) => page.goto(`/${framework}.html`));

    test('popover', async ({ page }) => {
      await page.getByRole('button', { name: 'Popover', exact: true }).click();
      await expect(page.getByText('Popover content')).toBeVisible();
      await page.getByRole('button', { name: 'Close popover' }).click();
      await expect(page.getByText('Popover content')).toBeHidden();
    });

    test('dialog', async ({ page }) => {
      await page.getByRole('button', { name: 'Dialog', exact: true }).click();
      await expect(page.getByRole('dialog', { name: 'Delete file?' })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toBeHidden();
    });

    test('tooltip', async ({ page }) => {
      await page.getByRole('button', { name: 'Tooltip', exact: true }).hover();
      await expect(page.getByRole('tooltip')).toBeVisible();
    });

    test('menu', async ({ page }) => {
      await page.getByRole('button', { name: 'Menu', exact: true }).click();
      await page.getByRole('menuitem', { name: 'Cut' }).focus();
      await page.keyboard.press('ArrowDown');
      await expect(page.getByRole('menuitem', { name: 'Copy' })).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('menu')).toBeHidden();
    });

    test('tabs show all panels', async ({ page }) => {
      await expect(page.getByRole('tabpanel')).toHaveText(['Panel one', 'Panel two', 'Panel three']);
    });
  });
}
