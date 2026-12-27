import { expect, test } from '@playwright/test';

// The other tests cover the hydration of markup from the server.
for (const framework of ['react', 'solid']) {
  test(`${framework}: renders the same markup without a server`, async ({ page }) => {
    const problems: string[] = [];
    page.on('pageerror', error => problems.push(error.message));
    page.on('console', message => message.type() === 'error' && problems.push(message.text()));

    const readParts = async (url: string) => {
      await page.goto(url);
      await page.locator('html[data-ready]').waitFor();
      return page.locator('main [data-part]').evaluateAll(parts =>
        parts.map(part => ({
          data: { ...(part as HTMLElement).dataset },
          offset: getComputedStyle(part).getPropertyValue('--surface-offset'),
          position: getComputedStyle(part).getPropertyValue('position-area'),
        })),
      );
    };

    const hydrated = await readParts(`/${framework}.html`);
    const rendered = await readParts(`/${framework}.html?client`);
    expect(hydrated.map(({ offset }) => offset)).toContain('8px');
    expect(rendered).toEqual(hydrated);

    const input = page.getByRole('combobox', { name: 'Food' });
    await expect(input).toHaveValue('Banana');
    await input.fill('man');
    await input.press('Enter');
    await expect(input).toHaveValue('Mango');
    expect(problems).toEqual([]);
  });
}
