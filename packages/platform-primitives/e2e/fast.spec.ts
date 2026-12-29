import { expect, test } from '@playwright/test';

type Host = HTMLElement & { open?: boolean };

test.describe('fast', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/fast.html');
    await page.locator('html[data-ready]').waitFor();
  });

  test('works in the shadow root of another element', async ({ page }) => {
    await page.evaluate(() => {
      const host = document.createElement('div');
      document.body.prepend(host);
      host.attachShadow({ mode: 'open' }).innerHTML = `
        <platform-popover>
          <button data-part="popover-trigger">Shadow trigger</button>
          <div data-part="popover-surface" popover>Shadow content</div>
        </platform-popover>`;
    });

    await page.getByRole('button', { name: 'Shadow trigger' }).click();
    await expect(page.getByText('Shadow content')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByText('Shadow content')).toBeHidden();
  });

  test('picks up parts that are added and releases removed ones', async ({ page }) => {
    await page.locator('platform-tabs').evaluate(tabs => {
      tabs
        .querySelector('[data-part="tabs-list"]')!
        .insertAdjacentHTML('beforeend', '<button data-part="tabs-tab" data-value="four and more">Four</button>');
      tabs.insertAdjacentHTML(
        'beforeend',
        '<div data-part="tabs-panel" data-value="four and more" hidden>Panel four</div>',
      );
      tabs.querySelector('[data-value="one"]')!.remove();
    });

    await page.getByRole('tab', { name: 'Four' }).click();
    await expect(page.getByRole('tabpanel', { name: 'Four' })).toHaveText('Panel four');
    await expect(page.locator('platform-tabs')).toHaveJSProperty('value', 'four and more');
  });

  test('reflects and accepts `open`', async ({ page }) => {
    const host = page.locator('#popover');
    const setOpen = (open: boolean) => host.evaluate((element: Host, value) => (element.open = value), open);

    await page.getByRole('button', { name: 'Popover', exact: true }).click();
    await expect(host).toHaveAttribute('open');
    await setOpen(false);
    await expect(page.getByText('Popover content')).toBeHidden();
    await setOpen(true);
    await expect(page.getByText('Popover content')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(host).not.toHaveAttribute('open');
  });
});
