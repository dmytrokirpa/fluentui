import { expect, test, type Page } from '@playwright/test';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const activeElement = (page: Page) => page.locator('*:focus');

/** Fills in everything that is required. */
async function complete(page: Page, email: string) {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Country').selectOption('Norway');
  await page.getByRole('combobox', { name: 'City' }).fill('osl');
  await page.keyboard.press('Enter');
  await page.getByRole('radio', { name: 'Large' }).check();
  await page.getByRole('checkbox', { name: 'Accept terms' }).check();
}

// React and Solid pages are hydrated, unless they are rendered by the client.
for (const variant of ['react', 'solid', 'react?client', 'solid?client', 'fast', 'html']) {
  const [framework, query = ''] = variant.split('?');
  test.describe(`${variant} form controls`, () => {
    const problems: string[] = [];

    test.beforeEach(async ({ page }) => {
      problems.length = 0;
      page.on('pageerror', error => problems.push(error.message));
      page.on('console', message => {
        if (['error', 'warning'].includes(message.type())) {
          problems.push(message.text());
        }
      });
      await page.goto(`/${framework}-form.html?${query}`);
      await page.locator('html[data-ready]').waitFor();
    });

    test.afterEach(() => expect(problems).toEqual([]));

    test('labels, hints and roles', async ({ page }) => {
      const email = page.getByRole('textbox', { name: 'Email' });
      await expect(email).toHaveAccessibleDescription('We never share it');
      await expect(email).not.toHaveAttribute('aria-invalid');
      await expect(page.getByRole('switch', { name: 'Newsletter' })).toBeChecked();
      await expect(page.getByRole('radiogroup', { name: 'Size' })).toHaveAccessibleDescription('Can be changed later');
      await expect(page.getByRole('combobox', { name: 'City' })).toHaveAttribute('aria-expanded', 'false');

      await page.getByText('Accept terms').click();
      await expect(page.getByRole('checkbox', { name: 'Accept terms' })).toBeChecked();
    });

    test('submitting shows all errors in the page and focuses the first', async ({ page }) => {
      await button(page, 'Submit').click();

      const email = page.getByLabel('Email');
      await expect(email).toBeFocused();
      await expect(email).toHaveAttribute('aria-invalid', 'true');
      await expect(page.getByText('Enter your email')).toBeVisible();
      await expect(email).toHaveAccessibleDescription('We never share it Enter your email');

      // Without text by the author it is the one of the browser.
      const country = page.getByLabel('Country');
      const message = await country.evaluate((element: HTMLSelectElement) => element.validationMessage);
      expect(message).not.toBe('');
      await expect(country).toHaveAccessibleDescription(message);
      await expect(page.getByRole('combobox', { name: 'City' })).toHaveAttribute('aria-invalid', 'true');

      const size = page.getByRole('radiogroup', { name: 'Size' });
      await expect(size).toHaveAttribute('aria-invalid', 'true');
      await expect(size).toHaveAccessibleDescription('Can be changed later Choose a size');
      await expect(page.getByRole('checkbox', { name: 'Accept terms' })).toHaveAttribute('aria-invalid', 'true');
      await expect(page.getByLabel('Comment')).not.toHaveAttribute('aria-invalid');
      await expect(page.locator('output')).toHaveText('none');

      // Each error disappears once it is corrected.
      await complete(page, 'a@example.com');
      await expect(page.locator('[aria-invalid]')).toHaveCount(0);
      await expect(page.getByText('Enter your email')).toBeHidden();
      await expect(page.getByText('Choose a size')).toBeHidden();
      await expect(country).toHaveAccessibleDescription('');

      await button(page, 'Submit').click();
      await expect(page.locator('output')).toHaveText(
        'email=a%40example.com&comment=Hello&country=no&city=Oslo&size=large&color=red&terms=on&news=on',
      );
    });

    test('does not complain before the user is done', async ({ page }) => {
      const email = page.getByLabel('Email');
      await email.focus();
      await page.keyboard.press('Tab');
      await expect(email).not.toHaveAttribute('aria-invalid');

      await email.pressSequentially('nope');
      await expect(email).not.toHaveAttribute('aria-invalid');
      await page.keyboard.press('Tab');
      await expect(email).toHaveAttribute('aria-invalid', 'true');
      // `typeMismatch` has no text of its own, the default is used.
      const message = await email.evaluate((element: HTMLInputElement) => element.validationMessage);
      await expect(page.getByText(message)).toBeVisible();
      await expect(page.getByText('Enter your email')).toBeHidden();

      // While correcting it the message is updated immediately.
      await email.fill('');
      await expect(page.getByText('Enter your email')).toBeVisible();
      await email.fill('a@example.com');
      await expect(email).not.toHaveAttribute('aria-invalid');
    });

    test('errors of the application', async ({ page }) => {
      const email = page.getByLabel('Email');
      await complete(page, 'taken@example.com');
      await button(page, 'Submit').click();
      await expect(page.getByText('This address is taken')).toBeVisible();
      await expect(email).toHaveAttribute('aria-invalid', 'true');

      await email.press('End');
      await email.press('Backspace');
      await expect(page.getByText('This address is taken')).toBeHidden();
      await expect(email).not.toHaveAttribute('aria-invalid');
      await button(page, 'Submit').click();
      await expect(page.locator('output')).toContainText('email=taken%40example.co&');
    });

    test('resetting the form', async ({ page }) => {
      await button(page, 'Submit').click();
      await expect(page.locator('[aria-invalid]')).toHaveCount(5);
      await page.getByRole('radio', { name: 'Blue' }).check();
      await page.getByRole('switch').click();
      await button(page, 'Reset').click();

      await expect(page.locator('[aria-invalid]')).toHaveCount(0);
      await expect(page.getByText('Enter your email')).toBeHidden();
      await expect(page.getByRole('radio', { name: 'Red' })).toBeChecked();
      await expect(page.getByRole('radio', { name: 'Large' })).not.toBeChecked();
      await expect(page.getByRole('switch')).toBeChecked();
    });

    test('keyboard', async ({ page }) => {
      await page.getByRole('radio', { name: 'Red' }).focus();
      await page.keyboard.press('ArrowDown');
      await expect(page.getByRole('radio', { name: 'Blue' })).toBeChecked();
      await page.keyboard.press('Tab');
      await expect(activeElement(page)).toHaveAccessibleName('Accept terms');
      await page.keyboard.press('Tab');
      await expect(activeElement(page)).toHaveAccessibleName('Newsletter');
      await page.keyboard.press('Space');
      await expect(page.getByRole('switch')).not.toBeChecked();
    });

    if (framework === 'fast') {
      test('the element reflects the value, also after a reset', async ({ page }) => {
        const color = page.locator('platform-radio[name="color"]');
        await page.getByRole('radio', { name: 'Blue' }).check();
        await expect(color).toHaveJSProperty('value', 'blue');
        await button(page, 'Reset').click();
        await expect(color).toHaveJSProperty('value', 'red');
        await expect(page.getByRole('radio', { name: 'Red' })).toBeChecked();

        await color.evaluate(element => element.setAttribute('value', 'blue'));
        await expect(page.getByRole('radio', { name: 'Blue' })).toBeChecked();
      });
    }

    if (framework === 'react' || framework === 'solid') {
      test('controlled radio buttons and a mixed checkbox', async ({ page }) => {
        const radio = (name: string) => page.getByRole('radio', { name });
        await expect(radio('Slow')).toBeChecked();
        await radio('Fast').click();
        await expect(radio('Fast')).toBeChecked();
        // Vetoed by the page.
        await radio('Warp').click();
        await expect(radio('Fast')).toBeChecked();
        await expect(radio('Warp')).not.toBeChecked();

        const all = page.getByRole('checkbox', { name: 'All' });
        const isMixed = () => all.evaluate((element: HTMLInputElement) => element.indeterminate);
        await expect.poll(isMixed).toBe(true);
        await all.click();
        await expect(page.getByRole('checkbox', { name: 'Part 2' })).toBeChecked();
        await expect.poll(isMixed).toBe(false);
        await page.getByRole('checkbox', { name: 'Part 1' }).click();
        await expect.poll(isMixed).toBe(true);
        await expect(all).not.toBeChecked();
      });
    }
  });
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  for (const framework of ['react', 'solid', 'html']) {
    test(`${framework}: the browser validates and submits`, async ({ page }) => {
      await page.goto(`/${framework}-form.html`);
      await button(page, 'Submit').click();
      await expect(page.getByLabel('Email')).toBeFocused();
      await expect(page).not.toHaveURL(/email=/);

      await page.getByLabel('Email').fill('a@example.com');
      await page.getByLabel('Country').selectOption('Peru');
      await page.getByLabel('City', { exact: true }).fill('Lima');
      await page.getByRole('radio', { name: 'Small' }).check();
      await page.getByRole('checkbox', { name: 'Accept terms' }).check();
      await button(page, 'Submit').click();
      await expect(page).toHaveURL(
        /email=a%40example.com&comment=Hello&country=pe&city=Lima&size=small&color=red&terms=on&news=on/,
      );
    });
  }
});
