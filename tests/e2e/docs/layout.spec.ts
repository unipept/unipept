import {test, expect} from '../fixtures';
import type {Page} from '@playwright/test';

async function open(page: Page, width: number, url: string) {
    await page.setViewportSize({width, height: 900});
    await page.goto(url);
    await expect(page.getByRole('main').locator('h1').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'no horizontal scroll').toBe(true);
}

test.describe('Documentation layout', () => {
    test('shows the menu, the page and On this page side by side on a wide screen', async ({page}) => {
        await open(page, 1600, '/apidocs');

        await expect(page.locator('.docs-layout__menu')).toBeVisible();
        await expect(page.locator('.ui-layout__toc')).toBeVisible();
        await expect(page.locator('.ui-layout__bar')).toBeHidden();
    });

    test('shows the request panel next to the fields of an API page on a wide screen', async ({page}) => {
        await open(page, 1600, '/apidocs/pept2lca');

        await expect(page.locator('#api-panel')).toBeVisible();
        await expect(page.locator('.ui-layout__bar')).toBeHidden();
    });

    test('moves On this page into a menu in the bar below 1280 px', async ({page}) => {
        await open(page, 1100, '/apidocs');

        await expect(page.locator('.ui-layout__toc')).toBeHidden();
        await expect(page.locator('.docs-layout__menu')).toBeVisible();
        await page.locator('.ui-layout__bar-toc').click();
        const menu = page.locator('.ui-layout__toc-menu');
        await expect(menu).toBeVisible();
        await menu.getByRole('link', {name: 'Large requests'}).click();
        await expect(menu).toBeHidden();
        await expect(page).toHaveURL(/#large-requests$/);
    });

    test('opens the request panel as a drawer below 1488 px', async ({page}) => {
        await open(page, 1100, '/apidocs/pept2lca');

        const panel = page.locator('#api-panel');
        const button = page.getByRole('button', {name: 'Request'});
        await expect(panel).toBeHidden();
        await button.click();
        await expect(panel).toBeVisible();
        await expect(panel.locator('.api-reference__scroll')).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(panel).toBeHidden();
        await expect(button).toBeFocused();
    });

    test('opens the menu as a drawer below 960 px, which a link or Escape closes', async ({page}) => {
        await open(page, 800, '/apidocs');

        const menu = page.locator('.docs-layout__menu');
        const button = page.getByRole('button', {name: 'Menu'});
        await expect(menu).toBeHidden();
        await button.click();
        await expect(menu).toBeVisible();
        await page.setViewportSize({width: 800, height: 400});
        await page.keyboard.press('PageDown');
        await expect.poll(() => menu.locator('.docs-layout__menu-scroll').evaluate(element => element.scrollTop),
            'the keys scroll the drawer').toBeGreaterThan(0);
        await page.keyboard.press('Escape');
        await expect(menu).toBeHidden();
        await expect(button).toBeFocused();

        await button.click();
        const scrolled = await page.evaluate(() => window.scrollY);
        await page.mouse.move(600, 600);
        await page.mouse.wheel(0, 800);
        await page.waitForTimeout(300);
        expect(await page.evaluate(() => window.scrollY), 'the page behind the drawer does not scroll').toBe(scrolled);

        await menu.getByRole('link', {name: 'pept2lca'}).click();
        await expect(page).toHaveURL(/\/apidocs\/pept2lca$/);
        await expect(menu).toBeHidden();
    });

    test('shows a code block on a dark background with a page that is opened directly', async ({page}) => {
        await open(page, 1600, '/umgap/filter');

        await expect(page.locator('.vp-doc div[class*="language-"]').first()).toHaveCSS('background-color', 'rgb(17, 24, 39)');
    });

    test('scrolls a long menu without a scrollbar and fades the edges with more items', async ({page}) => {
        await open(page, 1600, '/umgap/filter');
        const menu = page.locator('.docs-layout__menu-scroll');

        expect(await menu.evaluate(element => getComputedStyle(element).scrollbarWidth)).toBe('none');
        await expect(menu).toHaveAttribute('data-fade', 'bottom');

        await menu.evaluate(element => element.scrollTop = element.scrollHeight);
        await expect(menu).toHaveAttribute('data-fade', 'top');
    });

    test('stops at the end of a box, and scrolls the page with the next movement', async ({page}) => {
        await page.setViewportSize({width: 1600, height: 420});
        await page.goto('/umgap/filter');
        const menu = page.locator('.docs-layout__menu-scroll');
        await expect(menu).toHaveAttribute('data-fade', 'bottom');
        await menu.hover({position: {x: 100, y: 100}});

        for (let i = 0; i < 12; i++) {
            await page.mouse.wheel(0, 120);
        }
        await expect(menu).toHaveAttribute('data-fade', 'top');
        expect(await page.evaluate(() => window.scrollY)).toBe(0);

        // Firefox keeps a movement on the same box for 1.5 seconds
        await page.waitForTimeout(1800);
        await page.mouse.wheel(0, 200);
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    });

    test('fades the edges of code that is wider than the page, also on the next page', async ({page}) => {
        await open(page, 400, '/umgap/filter');
        const code = page.locator('.vp-doc pre').first();

        await expect(code).toHaveAttribute('data-fade', 'right');
        await code.evaluate(element => element.scrollLeft = element.scrollWidth);
        await expect(code).toHaveAttribute('data-fade', 'left');

        await page.getByRole('button', {name: 'Menu'}).click();
        await page.getByRole('link', {name: 'umgap prot2tryp', exact: true}).click();
        await expect(page).toHaveURL(/prot2tryp$/);
        await expect(page.locator('.vp-doc pre').first()).toHaveAttribute('data-fade', 'right');
    });
});
