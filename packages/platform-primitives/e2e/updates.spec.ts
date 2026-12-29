import { expect, test, type Page } from '@playwright/test';

// State is written to the elements, without rendering the parts. These are the cases in which the two could disagree.
for (const framework of ['react', 'solid']) {
  test.describe(`${framework} updates`, () => {
    const problems: string[] = [];

    /** Selected options have a `*`, hidden ones are in parentheses. */
    const options = (page: Page) =>
      page.locator('[aria-label="Plain options"] > *').evaluateAll(elements =>
        elements
          .map(element => {
            const text = `${element.textContent}${element.getAttribute('aria-selected') === 'true' ? '*' : ''}`;
            return (element as HTMLElement).hidden ? `(${text})` : text;
          })
          .join(' '),
      );

    test.beforeEach(async ({ page }) => {
      problems.length = 0;
      page.on('pageerror', error => problems.push(error.message));
      page.on('console', message => ['error', 'warning'].includes(message.type()) && problems.push(message.text()));
      await page.goto(`/${framework}-updates.html`);
      await page.locator('html[data-ready]').waitFor();
    });

    test.afterEach(() => expect(problems).toEqual([]));

    test('a prop that returns to its initial value after the state changed', async ({ page }) => {
      const input = page.getByRole('combobox', { name: 'Plain' });
      await input.fill('b');
      await input.press('Enter');
      expect(await options(page)).toBe('a b* c');

      await page.evaluate(() => window.update({ value: 'a' }));
      expect(await options(page)).toBe('a* b c');
    });

    test('an update keeps the state, and undoing the state keeps the update', async ({ page }) => {
      const input = page.getByRole('combobox', { name: 'Plain' });
      await input.fill('b');
      await page.evaluate(() => window.update({ title: 'first' }));
      expect(await options(page)).toBe('(a*) b (c)');

      await input.fill('');
      await page.evaluate(() => window.update({ title: 'second' }));
      expect(await options(page)).toBe('a* b c');
      await expect(page.getByRole('option', { name: 'b', includeHidden: true })).toHaveAttribute('title', 'second');
    });

    test('an option added while others are filtered', async ({ page }) => {
      const input = page.getByRole('combobox', { name: 'Plain' });
      await input.fill('c');
      await page.evaluate(() => window.update({ extra: true }));
      expect(await options(page)).toBe('(a*) (b) c cc');
      await input.press('ArrowDown');
      await input.press('Enter');
      await expect(input).toHaveValue('cc');
    });

    test('an attribute of the consumer replaces the default until it is removed', async ({ page }) => {
      const first = page.locator('[aria-label="Plain options"] > *').first();
      await expect(first).toHaveAttribute('role', 'option');
      await page.evaluate(() => window.update({ role: 'treeitem' }));
      await expect(first).toHaveAttribute('role', 'treeitem');
      await page.evaluate(() => window.update({}));
      await expect(first).toHaveAttribute('role', 'option');
    });

    test('a custom component receives props that depend on state', async ({ page }) => {
      const input = page.getByRole('combobox', { name: 'Custom' });
      await input.fill('y');
      await input.press('Enter');
      await expect(page.locator('[aria-label="Custom options"]')).toHaveText(/^\s*x\s*y\s*\(selected\)\s*$/);
    });

    test('text depends on state, and a part is mounted once', async ({ page }) => {
      const counter = page.getByRole('button');
      await counter.click();
      await page.evaluate(() => window.update({ title: 'new' }));
      await counter.click();
      await expect(counter).toHaveText('Count 2');
      await expect(counter).toHaveAttribute('data-count', '2');
      await expect(counter).toHaveAttribute('title', '2');

      const mounts = () => page.evaluate(() => window.log.filter(entry => entry.endsWith('mount')));
      expect(await mounts()).toEqual(['mount']);
      await page.evaluate(() => window.update({ hideCounter: true }));
      expect(await mounts()).toEqual(['mount', 'unmount']);
    });
  });
}

test('react: state is updated without rendering', async ({ page }) => {
  await page.goto('/react-updates.html');
  await page.locator('html[data-ready]').waitFor();
  await page.evaluate(() => window.log.splice(0));

  const input = page.getByRole('combobox', { name: 'Plain' });
  await input.press('ArrowDown');
  await input.press('ArrowDown');
  await expect(page.getByRole('option', { name: 'b' })).toHaveAttribute('data-active', '');
  await input.fill('c');
  await expect(page.getByRole('option')).toHaveText(['c']);
  await input.press('Enter');
  await expect(input).toHaveValue('c');

  expect(await page.evaluate(() => window.log)).toEqual([]);
});

test('react: state that changes between render and commit', async ({ page }) => {
  await page.goto('/react-updates.html');
  await page.locator('html[data-ready]').waitFor();

  // Read in the same task, before anything else happens.
  const hidden = await page.evaluate(() => {
    window.update({ title: 'new', typeInCommit: 'b' });
    const options = document.querySelectorAll<HTMLElement>('[aria-label="Plain options"] > *');
    return Array.from(options).map(option => option.hidden);
  });
  expect(hidden).toEqual([true, false, true]);
});

test('react: a ref callback is called for every element, also if it is a new one with every render', async ({
  page,
}) => {
  await page.goto('/react-updates.html');
  await page.locator('html[data-ready]').waitFor();
  await page.evaluate(() => window.update({ title: 'new' }));
  await page.evaluate(() => window.update({ hideCounter: true }));

  expect(await page.evaluate(() => window.log.filter(entry => entry.startsWith('ref')))).toEqual([
    'ref',
    'ref null',
    'ref',
    'ref null',
  ]);
});
