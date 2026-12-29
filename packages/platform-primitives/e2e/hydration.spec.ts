import { expect, test } from '@playwright/test';

// Hydration has to reuse the markup from the server. Frameworks can replace elements that don't match without a warning.
for (const framework of ['react', 'solid']) {
  for (const url of [`/${framework}.html`, `/${framework}-form.html`]) {
    test(`hydration keeps the markup of ${url}`, async ({ page }) => {
      const problems: string[] = [];
      page.on('pageerror', error => problems.push(error.message));
      page.on('console', message => ['error', 'warning'].includes(message.type()) && problems.push(message.text()));

      await page.addInitScript(() => {
        const changes: string[] = [];
        Object.assign(window, { changes });
        const observer = new MutationObserver(records => {
          for (const { type, attributeName, target } of records) {
            changes.push(`${type} ${attributeName ?? ''} ${(target as HTMLElement).dataset?.part ?? target.nodeName}`);
          }
        });
        // Before the scripts of the page, which are modules.
        document.addEventListener(
          'readystatechange',
          () =>
            observer.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true }),
          { once: true },
        );
      });

      // Polyfills change attributes.
      await page.goto(`${url}?native`);
      await page.locator('html[data-ready]').waitFor();
      expect(await page.locator('main [data-part]').count()).toBeGreaterThan(20);

      const changes = await page.evaluate(() => (window as unknown as { changes: string[] }).changes);
      const isExpected = (change: string) =>
        framework === 'react'
          ? // React writes these to all form controls.
            /^attributes (checked|name|type|value) .*(input|field|checkbox|switch)$/.test(change) ||
            change === 'childList  field-textarea'
          : // The text of the selected option is only known once options are mounted.
            /^attributes value .*combobox-input$/.test(change);
      expect(changes.filter(change => !isExpected(change))).toEqual([]);
      expect(problems).toEqual([]);
    });
  }
}
