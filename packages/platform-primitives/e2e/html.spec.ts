import { expect, test, type Page } from '@playwright/test';
import { combobox, dialog, menu, popover, renderPart, tabs, tooltip, type AnyPrimitive } from '../src/core/index';

const activeElement = (page: Page) => page.locator('*:focus');

test.describe('html', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/html.html');
    await page.locator('html[data-ready]').waitFor();
  });

  test('the markup of the page is what the primitives render', async ({ page }) => {
    const elements = await page.locator('main [data-part]:not([data-part="button"])').evaluateAll(parts =>
      parts.map(element => ({
        tag: element.localName,
        value: element.dataset.value ?? element.getAttribute('aria-controls') ?? element.id,
        attributes: Object.fromEntries(Array.from(element.attributes, ({ name, value }) => [name, value])),
      })),
    );
    expect(elements).toHaveLength(38);

    for (const { tag, value, attributes } of elements) {
      const [name, part] = attributes['data-part'].split('-');
      const definition = ({ combobox, dialog, menu, popover, tabs, tooltip } as Record<string, AnyPrimitive>)[name];
      const context = {
        id: '',
        options: { value: name === 'combobox' ? 'banana' : 'two' },
        state: definition.state({}),
      };
      const { defaults, owned } = renderPart(definition, part, context, { value });

      expect(tag).toBe(definition.parts[part].tag);
      for (const [attribute, expected] of Object.entries({ ...defaults, ...owned })) {
        const message = `${attribute} of ${name}-${part} "${value}"`;
        if (expected === undefined) {
          expect(attributes, message).not.toHaveProperty(attribute);
        } else if (/^-[a-z]/.test(String(expected))) {
          // Ids are up to the author. References have to exist.
          if (attribute !== 'id') {
            await expect(page.locator(`[id="${attributes[attribute]}"]`), message).toHaveCount(1);
          }
        } else {
          expect(attributes[attribute], message).toBe(expected === true ? '' : String(expected));
        }
      }
    }
  });

  test('surfaces are placed like the ones with inline styles', async ({ page }) => {
    const properties = ['position-area', 'position-try-fallbacks', 'margin-block', 'margin-inline', 'inset'];
    for (const definition of [popover, menu, tooltip, combobox] as AnyPrimitive[]) {
      for (const position of [undefined, 'above', 'below', 'before', 'after'] as const) {
        for (const align of [undefined, 'start', 'center', 'end'] as const) {
          const { style } = renderPart(
            definition,
            'surface',
            { id: '', options: { position, align }, state: definition.state({}) },
            {},
          );
          const [fromStylesheet, inline] = await page.evaluate(
            ([part, data, declarations, names]) =>
              [data, {}].map(dataset => {
                const element = document.createElement('div');
                if (dataset === data) {
                  element.dataset.part = part;
                  Object.entries(data).forEach(([key, value]) => value && (element.dataset[key] = value));
                } else {
                  Object.entries(declarations).forEach(([key, value]) => element.style.setProperty(key, value));
                }
                document.body.append(element);
                const computed = getComputedStyle(element);
                const values = names.map(name => computed.getPropertyValue(name));
                element.remove();
                return values;
              }),
            [`${definition.name}-surface`, { position, align }, style, properties] as const,
          );
          expect(fromStylesheet, `${definition.name} ${position} ${align}`).toEqual(inline);
        }
      }
    }
  });

  test('enhances content that is added later', async ({ page }) => {
    await page.locator('main').evaluate(main => {
      main.insertAdjacentHTML(
        'afterbegin',
        `<button data-part="menu-trigger" command="toggle-popover" commandfor="late">Late</button>
         <div id="late" data-part="menu-surface" popover role="menu" focusgroup="menu">
           <button data-part="menu-item" role="menuitem" command="hide-popover" commandfor="late">First</button>
           <button data-part="menu-item" role="menuitem" command="hide-popover" commandfor="late">Last</button>
         </div>`,
      );
      main
        .querySelector('[role="tablist"]')!
        .insertAdjacentHTML(
          'beforeend',
          `<button data-part="tabs-tab" role="tab" aria-selected="false" aria-controls="four">Four</button>`,
        );
      main.insertAdjacentHTML(
        'beforeend',
        '<div id="four" data-part="tabs-panel" role="tabpanel" hidden>Panel 4</div>',
      );
    });

    await page.getByRole('button', { name: 'Late' }).press('ArrowUp');
    await expect(activeElement(page)).toHaveText('Last');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('menu')).toBeHidden();

    await page.getByRole('tab', { name: 'Four' }).click();
    await expect(page.getByRole('tabpanel')).toHaveText('Panel 4');
    await expect(page.getByRole('tab', { selected: true })).toHaveText('Four');
  });

  test('comboboxes: free text, a different filter and options that are added later', async ({ page }) => {
    await page.locator('[data-part="combobox-control"]').evaluate((control: HTMLElement) => {
      control.dataset.freeform = '';
      control.dataset.filter = 'starts-with';
      control
        .querySelector('[role="listbox"]')!
        .insertAdjacentHTML(
          'beforeend',
          '<div data-part="combobox-option" role="option" aria-selected="false" data-value="apricot">Apricot</div>',
        );
    });
    const input = page.getByRole('combobox', { name: 'Food' });
    const value = page.locator('input[name="food"]');

    await input.fill('ap');
    await expect(page.getByRole('option')).toHaveText(['Apple', 'Apricot']);
    await expect(input).not.toHaveAttribute('aria-activedescendant');
    await input.press('ArrowUp');
    await input.press('Enter');
    await expect(value).toHaveValue('apricot');
    await expect(page.getByRole('option', { includeHidden: true, selected: true })).toHaveText('Apricot');

    await input.fill('Toast');
    await input.press('Tab');
    await expect(input).toHaveValue('Toast');
    await expect(value).toHaveValue('Toast');
  });

  test('works with changes made by other scripts and leaves other attributes alone', async ({ page }) => {
    await page.evaluate(() => {
      const [one, two] = ['one', 'two'].map(id => document.getElementById(id)!);
      const [tabOne, tabTwo] = ['tab-one', 'tab-two'].map(id => document.getElementById(id)!);
      tabTwo.setAttribute('aria-selected', 'false');
      tabTwo.removeAttribute('focusgroupstart');
      tabOne.setAttribute('aria-selected', 'true');
      two.hidden = true;
      one.hidden = false;
      one.tabIndex = -1;
    });

    await page.getByRole('tab', { name: 'Three' }).click();
    await expect(page.getByRole('tabpanel')).toHaveText('Panel three');
    await expect(page.getByRole('tab', { selected: true })).toHaveText('Three');
    await expect(page.locator('#one')).toHaveAttribute('tabindex', '-1');
    await expect(page.locator('#tab-three')).toHaveAttribute('aria-controls', 'three');
  });

  test('keeps nested menus apart and supports manual activation', async ({ page }) => {
    await page.locator('main').evaluate(main => {
      main.insertAdjacentHTML(
        'afterbegin',
        `<button data-part="menu-trigger" command="toggle-popover" commandfor="outer">Outer</button>
         <div id="outer" data-part="menu-surface" popover role="menu" focusgroup="menu">
           <button data-part="menu-item" role="menuitem" command="hide-popover" commandfor="outer">Outer item</button>
           <button data-part="menu-trigger" command="toggle-popover" commandfor="inner">More</button>
           <div id="inner" data-part="menu-surface" popover role="menu" focusgroup="menu">
             <button data-part="menu-item" role="menuitem" command="hide-popover" commandfor="inner">Inner item</button>
           </div>
         </div>`,
      );
      main.querySelector<HTMLElement>('[role="tablist"]')!.dataset.activation = 'manual';
    });

    await page.getByRole('button', { name: 'Outer' }).press('ArrowDown');
    await expect(activeElement(page)).toHaveText('Outer item');
    await page.getByRole('button', { name: 'More' }).click();
    await expect(activeElement(page)).toHaveText('Inner item');
    await expect(page.locator('#outer')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#inner')).toBeHidden();
    await page.keyboard.press('Escape');

    await page.getByRole('tab', { name: 'Two' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(activeElement(page)).toHaveText('Three');
    await expect(page.getByRole('tabpanel')).toHaveText('Panel two');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('tabpanel')).toHaveText('Panel three');
  });
});
