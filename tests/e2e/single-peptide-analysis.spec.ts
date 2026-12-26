import {test, expect} from './fixtures';
import type {Download, Locator, Page} from '@playwright/test';

/** The card of the report with the given id in its heading. */
const card = (page: Page, id: string) => page.locator('section', {has: page.locator(`#${id}:is(h2, h3)`)});

/** Whether the visualisation of a card has the size of its box. */
const fills = (card: Locator) => card.locator('.spa-report__chart').evaluate(box => {
    const svg = box.querySelector('svg')?.getBoundingClientRect();
    const outer = box.getBoundingClientRect();
    return !!svg && Math.abs(svg.width - outer.width) < 1 && Math.abs(svg.height - outer.height) < 1;
});

/** Takes the file system access API away, so that an export is a download that the test can read. */
const saveAsDownload = (page: Page) => page.addInitScript(() => delete (window as {showSaveFilePicker?: unknown}).showSaveFilePicker);

/** The download that starts with a click on a choice of the open menu, with its content. */
async function download(page: Page, choice: string | RegExp): Promise<{name: string, content: Buffer}> {
    const downloading: Promise<Download> = page.waitForEvent('download');
    await page.getByRole('menuitem', {name: choice}).click();
    const file = await downloading;
    const chunks: Buffer[] = [];
    for await (const chunk of await file.createReadStream()) {
        chunks.push(chunk as Buffer);
    }
    return {name: file.suggestedFilename(), content: Buffer.concat(chunks)};
}

/** Holds the requests to an address until the test calls the function that it gives. */
async function hold(page: Page, url: string): Promise<() => void> {
    let release = () => {};
    const held = new Promise<void>(resolve => release = resolve);
    await page.route(url, async route => {
        await held;
        await route.continue();
    });
    return release;
}

/**
 * Waits until an action has replaced the report by the report of another analysis. The old report fades out before the
 * new analysis starts, so its headings are still on the page right after the action.
 */
async function nextReport(page: Page, action: () => Promise<unknown>): Promise<void> {
    await page.locator('h2#taxonomy').evaluate(heading => heading.setAttribute('data-test-mark', 'old'));
    await action();
    await expect(page.locator('h2#taxonomy:not([data-test-mark="old"])')).toBeVisible({timeout: 30000});
}

/**
 * Waits until a menu is fully shown. Vuetify gives the Escape key to a menu a moment after it opens, so a key press right
 * after the click would do nothing.
 */
const fullyShown = (page: Page, menu: Locator) =>
    expect(page.locator('.v-overlay__content', {has: menu}).last()).toHaveCSS('opacity', '1');

test('Single Peptide Analysis works', async ({page}) => {
    await page.goto('/spa');

    await expect(page.getByRole('heading', {name: 'Single Peptide Analysis'})).toBeVisible();

    // The example of the start page
    await expect(page.getByLabel('Peptide sequence')).toHaveAttribute('placeholder', 'Peptide sequence, for example VVGLSTLPEIYEK');
    await page.getByLabel('Peptide sequence').fill('VVGLSTLPEIYEK');

    const searchButton = page.getByRole('button', {name: 'Search', exact: true});
    await expect(searchButton).toBeEnabled();
    await searchButton.click();

    await expect(page).toHaveURL(/.*\/spa\/VVGLSTLPEIYEK.*/, {timeout: 30000});

    await expect(page.getByText('Lowest common ancestor').first()).toBeVisible();
    await expect(page.locator('.spa-fact', {hasText: 'Annotated proteins'}).locator('dd')).toHaveText('19 of 19', {timeout: 30000});
    const lineage = page.getByRole('list', {name: 'Lineage'});
    await expect(lineage.getByRole('listitem').filter({hasText: 'family · LCA'})).toContainText('Saccharomycetaceae');
    await expect(lineage.getByRole('link', {name: /5 genera/})).toBeVisible();
    await expect(page.getByText('Matched proteins').first()).toBeVisible();
    await expect(page.getByText('GO terms').first()).toBeVisible();
    await expect(page.getByText('EC numbers').first()).toBeVisible();
    await expect(page.getByText('InterPro').first()).toBeVisible();
});

test('Single Peptide Analysis shows the taxonomy as an icicle, and as a tree on request', async ({page}) => {
    await page.goto('/spa/MDGTEYIIVK?equate=true');

    const icicle = page.locator('.icicle svg');
    await expect(icicle.locator('.cell').first()).toBeVisible({timeout: 30000});
    await expect(icicle.locator('.header', {hasText: 'GENUS'})).toBeVisible();
    await expect(icicle.locator('.cell', {hasText: 'Blautia'}).first()).toContainText('4 proteins');

    // The chart buttons are in the header of the card, not in a bar above the chart
    const taxonomy = card(page, 'taxonomy');
    await expect(taxonomy.locator('.report-card__actions').getByRole('button', {name: 'Reset the view'})).toBeVisible();
    await expect(taxonomy.locator('.control-bar')).toBeHidden();
    await expect(taxonomy).toContainText('4 proteins in 3 organisms, all in the genus Blautia');

    const height = async () => (await taxonomy.boundingBox())!.height;
    const first = await height();

    // The chart buttons stay the same elements when the view changes
    const reset = taxonomy.getByRole('button', {name: 'Reset the view'});
    await reset.evaluate(button => button.dataset.before = 'switch');

    await page.getByRole('button', {name: 'Tree', exact: true}).click();
    await expect(reset).toHaveAttribute('data-before', 'switch');
    await expect(icicle).toHaveCount(0);
    await expect(page.locator('.spa-report__chart svg')).toBeVisible();
    await expect.poll(() => fills(taxonomy)).toBe(true);

    await page.getByRole('button', {name: 'Icicle', exact: true}).click();
    await expect(icicle.locator('.cell').first()).toBeVisible();
    await expect.poll(height).toBe(first);
    await expect.poll(() => fills(taxonomy)).toBe(true);
});

test('Single Peptide Analysis zooms in on the icicle and resets it', async ({page}) => {
    await page.goto('/spa/MDGTEYIIVK?equate=true');
    const taxonomy = card(page, 'taxonomy');
    const cell = taxonomy.locator('.icicle svg .cell', {hasText: 'Blautia'}).first();
    await expect(cell).toBeVisible({timeout: 30000});
    const left = async () => Math.round((await cell.boundingBox())!.x);
    const first = await left();

    await cell.click();
    await expect.poll(left).toBeLessThan(first);

    await taxonomy.getByRole('button', {name: 'Reset the view'}).click();
    await expect.poll(left).toBe(first);
});

test('Single Peptide Analysis shows a visualisation in fullscreen with the controls of the report', async ({page}) => {
    await page.goto('/spa/MDGTEYIIVK?equate=true');

    const taxonomy = card(page, 'taxonomy');
    await expect(page.locator('.icicle svg .cell').first()).toBeVisible({timeout: 30000});
    // The card gives the same instructions as the bar in fullscreen
    await expect(taxonomy).toContainText('Click a cell to zoom in. Click the first column or right-click to zoom out.');
    // With the keyboard, because a click gives the button no focus in Safari
    await taxonomy.getByRole('button', {name: 'Fullscreen'}).press('Enter');

    const bar = page.locator('.fullscreen-box__bar');
    await expect(bar).toBeVisible();
    await expect(page.getByRole('region', {name: 'Taxonomy'})).toBeVisible();
    // The bar shows how to use the icicle, with a right click instead of Escape, which leaves fullscreen
    await expect(bar).toContainText('Click a cell to zoom in. Click the first column or right-click to zoom out.');
    await expect(bar).not.toContainText('Escape');
    await expect.poll(() => page.evaluate(() => document.fullscreenElement?.classList.contains('fullscreen-box'))).toBe(true);
    // The bar of the visualisation itself, with its round buttons, stays hidden
    await expect(page.locator('.control-bar')).toBeHidden();

    // The segments work in fullscreen, and the tree fills the screen below the bar
    await bar.getByRole('button', {name: 'Tree', exact: true}).click();
    await expect(bar).toContainText('Scroll to zoom and drag to move the tree.');
    await expect.poll(() => page.evaluate(() => {
        const chart = document.fullscreenElement?.querySelector('.spa-report__chart svg')?.getBoundingClientRect();
        return chart && [chart.left, window.innerWidth - chart.right, window.innerHeight - chart.bottom];
    })).toEqual([0, 0, 0]);

    await bar.getByRole('button', {name: 'Exit fullscreen'}).click();
    await expect.poll(() => page.evaluate(() => document.fullscreenElement)).toBeNull();
    await expect(bar).toHaveCount(0);
    await expect(taxonomy.getByRole('button', {name: 'Fullscreen'})).toBeFocused();
    await expect.poll(() => fills(taxonomy)).toBe(true);
});

test('Single Peptide Analysis downloads a visualisation from a menu of image formats', async ({page}) => {
    await saveAsDownload(page);
    await page.setViewportSize({width: 1500, height: 900});
    await page.goto('/spa/VVGLSTLPEIYEK?equate=true');

    const taxonomy = card(page, 'taxonomy');
    // A label of the icicle is cut with an ellipsis, a character outside Latin-1
    await expect(page.locator('.icicle svg .cell', {hasText: '…'}).first()).toBeAttached({timeout: 30000});
    const button = taxonomy.locator('.report-card__head').getByRole('button', {name: 'Download as image'});
    await expect(button).toHaveAttribute('aria-haspopup', 'menu');

    // The keyboard opens the menu, moves through it, and Escape returns to the button
    await button.focus();
    await page.keyboard.press('Enter');
    const menu = page.getByRole('menu', {name: 'Download as image'});
    await expect(menu.getByRole('menuitem')).toHaveText([
        /SVG\s*Vector image, can be edited/,
        /PNG\s*1\s134 × 500 pixels/,
        /PNG, high resolution\s*4\s536 × 2\s000 pixels/
    ]);
    await expect(menu.getByRole('menuitem').first()).toBeFocused();
    await fullyShown(page, menu);
    // A line separates the vector image from the PNG images, and the arrow keys pass over it
    await expect(menu.getByRole('separator')).toHaveCount(1);
    await page.keyboard.press('ArrowDown');
    await expect(menu.getByRole('menuitem').nth(1)).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await expect(menu.getByRole('menuitem').first()).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(button).toBeFocused();

    const choose = async (name: RegExp) => {
        await button.click();
        const file = await download(page, name);
        await expect(menu).toBeHidden();
        return file;
    };

    const svg = await choose(/^SVG/);
    expect(svg.name).toBe('unipept_VVGLSTLPEIYEK_taxonomy_icicle.svg');
    expect(svg.content.toString('utf8').startsWith('<svg')).toBe(true);
    expect(svg.content.toString('utf8')).toContain('…');

    // The width of a PNG is in its header, at byte 16
    const png = await choose(/^PNG, 1/);
    const high = await choose(/^PNG, high resolution/);
    expect(png.name).toBe('unipept_VVGLSTLPEIYEK_taxonomy_icicle.png');
    expect(png.content.readUInt32BE(16)).toBe(1134);
    expect(high.content.readUInt32BE(16)).toBe(4 * 1134);

    // In fullscreen the menu opens in the element that fills the screen
    await taxonomy.locator('.report-card__head').getByRole('button', {name: 'Fullscreen'}).click();
    await page.locator('.fullscreen-box__bar').getByRole('button', {name: 'Download as image'}).click();
    await expect.poll(() => page.evaluate(() => !!document.fullscreenElement?.querySelector('[role=menu]'))).toBe(true);
    expect((await download(page, /^SVG/)).name).toBe('unipept_VVGLSTLPEIYEK_taxonomy_icicle.svg');
});

test('Single Peptide Analysis shows the functional annotations in a part per kind', async ({page}) => {
    await page.goto('/spa/MDGTEYIIVK?equate=true');

    const fn = card(page, 'function');
    await expect(fn).toContainText('3 of the 4 matched proteins have an annotation', {timeout: 30000});

    // The overview has a line per kind of annotation, with a link to its part
    const overview = fn.locator('.spa-report__overview');
    await expect(overview.getByRole('link', {name: 'GO terms'})).toHaveAttribute('href', /equate=true#go-terms$/);
    await expect(overview).toContainText('3 proteins · 5 terms');
    await expect(overview).toContainText('0 proteins · 0 numbers');
    await expect(overview).toContainText('3 proteins · 4 entries');

    // The parts are cards of their own below the Function card, as ranked rows without a header row
    const go = card(page, 'go-terms');
    await expect(fn.locator('h3')).toHaveCount(0);
    await expect(go.locator('h3#go-terms')).toBeVisible();
    await expect(go.locator('.report-card__result')).toHaveText('3 proteins · 5 terms');
    await expect(card(page, 'interpro').locator('.report-card__result')).toHaveText('3 proteins · 4 entries');
    await expect(go.getByRole('columnheader')).toHaveCount(0);
    await expect(go.getByRole('listitem').first()).toContainText('3 proteins');
    await go.getByRole('button', {name: /Molecular function/}).click();
    await expect(go.getByText('ATP binding')).toBeVisible();

    const ec = card(page, 'ec-numbers');
    await expect(ec).toContainText('No matched protein has an EC number.');
    await expect(ec.getByRole('list')).toHaveCount(0);
    await expect(ec.getByRole('button')).toHaveCount(0);
});

test('Single Peptide Analysis filters a functional table and exports the rows that are shown', async ({page}) => {
    await saveAsDownload(page);
    await page.goto('/spa/MDGTEYIIVK?equate=true');

    const go = card(page, 'go-terms');
    await go.getByRole('button', {name: /Molecular function/}).click({timeout: 30000});
    await expect(go.getByRole('listitem')).toHaveCount(4);
    await go.getByLabel('Filter the GO terms').fill('binding');
    await expect(go.getByRole('listitem')).toHaveCount(3);

    await go.getByRole('button', {name: 'Download the table'}).click();
    const csv = (await download(page, 'Semicolon separated, CSV, European')).content.toString('utf8');
    expect(csv.trim().split('\n')).toHaveLength(4);
    expect(csv).toContain('ATP binding');
    expect(csv).not.toContain('GO:0044183');

    await go.getByLabel('Filter the GO terms').fill('xyz');
    await expect(go.getByText('No GO term in this list matches "xyz"')).toBeVisible();
    await expect(go.getByRole('list')).toHaveCount(0);

    // The filter stays when the namespace changes
    await go.getByRole('button', {name: /Cellular component/}).click();
    await expect(go.getByLabel('Filter the GO terms')).toHaveValue('xyz');
});

test('Single Peptide Analysis exports the lineage table of the organisms', async ({page}) => {
    await saveAsDownload(page);
    await page.goto('/spa/VVGLSTLPEIYEK?equate=true');

    const taxonomy = card(page, 'taxonomy');
    const subtitle = taxonomy.locator('.report-card__result');
    await expect(subtitle).toContainText(/organisms/, {timeout: 30000});
    const organisms = Number((await subtitle.textContent())!.match(/in ([\d\s]+) organisms/)![1].replace(/\s/g, ''));

    await taxonomy.getByRole('button', {name: 'Download the lineage table'}).click();
    const {name, content} = await download(page, 'Semicolon separated, CSV, European');
    expect(name).toBe('unipept_VVGLSTLPEIYEK_lineage_table.csv');
    const lines = content.toString('utf8').trim().split('\n');
    expect(lines[0]).toMatch(/^"?organism"?;"?ncbi taxon id"?;"?proteins"?;"?domain"?;"?realm"?;"?kingdom"?;/);
    expect(lines[0]).toContain('genus');
    expect(lines).toHaveLength(organisms + 1);

    // Only the icicle has the lineage table
    await taxonomy.getByRole('button', {name: 'Tree', exact: true}).click();
    await expect(taxonomy.getByRole('button', {name: 'Download the lineage table'})).toHaveCount(0);
    await expect(taxonomy.getByRole('button', {name: 'Download as image'})).toBeVisible();
});

test('Single Peptide Analysis says that a file could not be saved, but not when the save is cancelled', async ({page}) => {
    // Every save dialog ends in the error that the test chooses, as it does after a cancel
    await page.addInitScript(() => {
        const showSaveFilePicker = () => {
            document.documentElement.dataset.asked = String(Number(document.documentElement.dataset.asked ?? 0) + 1);
            return Promise.reject(new DOMException('', document.documentElement.dataset.error));
        };
        Object.assign(window, {showSaveFilePicker, showOpenFilePicker: showSaveFilePicker});
    });
    await page.goto('/spa/MDGTEYIIVK?equate=true');
    const taxonomy = card(page, 'taxonomy');
    await expect(taxonomy.locator('.icicle svg .cell').first()).toBeVisible({timeout: 30000});

    const root = page.locator('html');
    let asked = 0;
    const save = async (menu: string, choice: RegExp, error: string) => {
        await root.evaluate((element, name) => element.dataset.error = name, error);
        await taxonomy.getByRole('button', {name: menu}).click();
        await page.getByRole('menuitem', {name: choice}).click();
        await expect(root).toHaveAttribute('data-asked', String(++asked));
        await expect(page.getByRole('menu')).toHaveCount(0);
    };
    const message = page.getByRole('alert').filter({hasText: 'The file could not be saved. Please try again.'});

    for (const [menu, choice] of [['Download the lineage table', /^Comma/], ['Download as image', /^SVG/]] as const) {
        await save(menu, choice, 'NotAllowedError');
        await expect(message).toBeInViewport();

        await save(menu, choice, 'AbortError');
        await expect(taxonomy.getByRole('button', {name: menu})).toBeEnabled();
        await expect(message).toHaveCount(0);
    }

    // In fullscreen the message is in the element that fills the screen, where it can be dismissed
    await taxonomy.getByRole('button', {name: 'Fullscreen'}).click();
    const box = page.locator('.fullscreen-box');
    await box.locator('.fullscreen-box__bar').getByRole('button', {name: 'Download as image'}).click();
    await root.evaluate(element => element.dataset.error = 'NotAllowedError');
    await page.getByRole('menuitem', {name: /^SVG/}).click();
    await expect(box.getByRole('alert')).toBeInViewport();
    await box.getByRole('button', {name: 'Dismiss'}).click();
    await expect(message).toHaveCount(0);
});

test('Single Peptide Analysis puts the controls of a card in rows of their own on a phone', async ({page}) => {
    await page.setViewportSize({width: 390, height: 900});
    await page.goto('/spa/MDGTEYIIVK?equate=true');

    const go = card(page, 'go-terms');
    const namespace = go.getByRole('button', {name: /^GO namespace/});
    await expect(namespace).toHaveAttribute('aria-haspopup', 'listbox', {timeout: 30000});
    await expect(go.getByRole('button', {name: /^Molecular function/})).toHaveCount(0);

    await namespace.click();
    await page.getByRole('option', {name: 'Molecular function (4)'}).click();
    await expect(go.getByRole('list')).toContainText('ATP binding');

    // The bar and the count are below the name
    const row = go.getByRole('listitem').first();
    const name = await row.locator('strong').boundingBox();
    const count = await row.getByText(/^\d+ proteins?$/).boundingBox();
    expect(count!.y).toBeGreaterThan(name!.y + name!.height);

    // No header or card content is wider than its card
    for (const head of await page.locator('.report-card__head').all()) {
        expect(await head.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    }
    const proteins = card(page, 'proteins');
    await proteins.getByRole('button', {name: /^Annotations of/}).first().click();
    for (const section of await page.locator('.report-card').all()) {
        expect(await section.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    }

    // With room, the namespaces are segments again
    await page.setViewportSize({width: 1500, height: 900});
    await expect(go.getByRole('button', {name: /^Molecular function/})).toBeVisible();
    await expect(go.locator('.control-select')).toHaveCount(0);
});

test('Single Peptide Analysis shows five rows per page in a functional table', async ({page}) => {
    await page.goto('/spa/AALTER?equate=true');

    const go = card(page, 'go-terms');
    await go.getByRole('button', {name: /^Molecular function/}).click({timeout: 60000});
    await expect(go.getByRole('listitem')).toHaveCount(5);
    await expect(go.getByRole('listitem').first()).toContainText(/\d proteins$/);
    await expect(go.getByText('1–5 of 6')).toBeVisible();
    await expect(go.getByRole('button', {name: 'Previous page'})).toBeDisabled();

    await go.getByRole('button', {name: 'Next page'}).click();
    await expect(go.getByRole('listitem')).toHaveCount(1);
    await expect(go.getByText('6–6 of 6')).toBeVisible();

    // A filter starts at the first page, and a single page has no pager
    await go.getByLabel('Filter the GO terms').fill('binding');
    await expect(go.getByRole('button', {name: 'Next page'})).toHaveCount(0);

    // Without more than five rows, a part has no pager
    await expect(card(page, 'interpro').getByRole('listitem')).toHaveCount(3);
    await expect(card(page, 'interpro').getByRole('button', {name: 'Next page'})).toHaveCount(0);
});

test('Single Peptide Analysis filters InterPro on a category', async ({page}) => {
    await page.goto('/spa/MDGTEYIIVK?equate=true');

    const ipr = card(page, 'interpro');
    await expect(ipr.getByRole('listitem')).toHaveCount(4, {timeout: 30000});
    await ipr.getByRole('button', {name: /^InterPro category/}).click();
    await expect(page.getByRole('option', {name: 'All categories (4)'})).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('option', {name: 'Active site (0)'})).toHaveAttribute('aria-disabled', 'true');
    // The keys skip the categories without entries
    await page.keyboard.press('End');
    await page.keyboard.press('ArrowUp');
    await expect(page.getByRole('option', {name: 'Family (1)'})).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(ipr.getByRole('button', {name: /^InterPro category/})).toBeFocused();
    await expect(ipr.getByRole('listitem')).toHaveCount(1);
    await expect(ipr.getByRole('list')).toContainText('GroES chaperonin family');
    await expect(ipr.getByRole('listitem').locator('.ranked-terms__detail')).toHaveText('family');
});

test('Single Peptide Analysis shows the EC numbers as a table or as a tree', async ({page}) => {
    await page.goto('/spa/AALTER?equate=true');

    const ec = card(page, 'ec-numbers');
    await expect(ec.getByRole('list')).toBeVisible({timeout: 60000});
    await expect(ec.getByRole('button', {name: 'Download the table'})).toBeVisible();
    await expect(ec.getByRole('button', {name: 'Download as image'})).toHaveCount(0);

    const height = async () => (await ec.boundingBox())!.height;
    const first = await height();

    await ec.getByRole('button', {name: 'Tree', exact: true}).click();
    await expect(ec.getByRole('list')).toHaveCount(0);
    await expect(ec.locator('.spa-report__chart svg')).toBeVisible();
    await expect.poll(() => fills(ec)).toBe(true);
    // Each EC class has the colour of its branch, not the grey of a node without colour
    await expect.poll(() => ec.locator('.spa-report__chart svg circle').evaluateAll(circles => circles
        .map(circle => getComputedStyle(circle).fill)
        .filter(fill => fill !== 'rgb(170, 170, 170)' && fill !== 'rgb(255, 255, 255)').length)).toBeGreaterThan(0);
    await expect(ec.locator('.report-card__actions').getByRole('button', {name: 'Reset the view'})).toBeVisible();
    await expect(ec.getByRole('button', {name: 'Download the table'})).toHaveCount(0);
    await expect(ec.locator('.report-card__head').getByRole('button', {name: 'Download as image'})).toBeVisible();
    await expect(ec.locator('.control-bar')).toBeHidden();

    // Back to the table, the card has its first height again
    await ec.getByRole('button', {name: 'Table', exact: true}).click();
    await expect(ec.getByRole('list')).toBeVisible();
    await expect.poll(height).toBeCloseTo(first);
});

test('Single Peptide Analysis marks the links in its tables as the docs do', async ({page}) => {
    await page.goto('/spa/MDGTEYIIVK?equate=true');

    const ipr = card(page, 'interpro');
    const code = ipr.getByRole('link', {name: 'IPR:020818'});
    await expect(code).toHaveClass(/ui-link/, {timeout: 30000});
    // The page has the shared styles and their tokens, also without a docs page before it
    await expect(code).toHaveCSS('color', 'rgb(143, 91, 0)');
    await expect(code).toHaveAttribute('target', '_blank');

    const proteins = card(page, 'proteins');
    const entry = proteins.getByRole('link', {name: 'A0ABR7IJG5'});
    await expect(entry).toHaveClass(/ui-link/);
    await expect(entry).toHaveAttribute('href', 'https://www.uniprot.org/uniprot/A0ABR7IJG5');

    await proteins.getByLabel('Filter the matched proteins').fill('xyz');
    await expect(proteins.getByText('No UniProt entry matches "xyz"')).toBeVisible();
});

test('Single Peptide Analysis follows a link to a part of the report after the analysis', async ({page}) => {
    await page.goto('/spa/MDGTEYIIVK?equate=true#interpro');

    const heading = page.locator('h3#interpro');
    await expect(heading).toBeVisible({timeout: 30000});
    await expect.poll(async () => (await heading.boundingBox())?.y ?? Infinity).toBeLessThan(300);
    await expect(page.locator('.ui-layout__toc .page-toc__link--active')).toHaveText('InterPro');
});

test('Single Peptide Analysis filters the matched proteins', async ({page}) => {
    await page.goto('/spa/MDGTEYIIVK?equate=true');

    const proteins = card(page, 'proteins');
    await expect(proteins).toContainText('4 UniProt entries', {timeout: 30000});
    await expect(proteins.locator('.ui-rows > li')).toHaveCount(4);
    await expect(proteins.getByRole('button', {name: 'Next page'})).toHaveCount(0);
    await proteins.getByLabel('Filter the matched proteins').fill('luti');
    await expect(proteins.locator('.ui-rows > li')).toHaveCount(1);
});

test('Single Peptide Analysis shows the annotations of a matched protein', async ({page}) => {
    await page.goto('/spa/MDGTEYIIVK?equate=true');

    const proteins = card(page, 'proteins');
    const row = proteins.locator('.ui-rows > li').filter({hasText: 'A0ABR7IJG5'});
    await expect(row).toContainText('Blautia difficilis', {timeout: 30000});
    await expect(row.getByRole('img', {name: '5 GO terms'})).toHaveText('GO 5');
    await expect(row.getByRole('img', {name: 'No EC numbers'})).toHaveText('EC');
    await expect(row.getByRole('img', {name: '4 InterPro entries'})).toHaveText('IPR 4');

    const toggle = row.getByRole('button', {name: 'Annotations of A0ABR7IJG5'});
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const details = page.locator(`#${await toggle.getAttribute('aria-controls')}`);
    await expect(details.getByRole('link', {name: 'GO:0005524'})).toHaveAttribute('href', /amigo.*GO:0005524$/);
    await expect(details).toContainText('molecular function · 3 of 4 proteins');
    await expect(details.getByRole('link', {name: 'IPR:020818'})).toHaveAttribute('href', /interpro\/search\/text\/IPR020818/);
    await expect(details.locator('section', {hasText: 'EC numbers'})).toContainText('None');

    // A protein without annotations shows the three kinds, each with None. The keyboard opens it, because a
    // click right after the first one sometimes only gives the button the focus in Firefox.
    const bare = proteins.locator('.ui-rows > li').filter({hasText: 'A0ACT0YYS3'});
    await bare.getByRole('button', {name: /^Annotations of/}).press('Enter');
    await expect(bare.getByText('None')).toHaveCount(3);

    await toggle.click();
    await expect(details).toHaveCount(0);
});

test('Single Peptide Analysis exports all matched proteins as a table', async ({page}) => {
    await saveAsDownload(page);
    await page.goto('/spa/VVGLSTLPEIYEK?equate=true');

    const proteins = card(page, 'proteins');
    await expect(proteins.locator('.ui-rows > li')).toHaveCount(5, {timeout: 60000});

    // The menu offers comma, semicolon and tab separated files
    const button = proteins.getByRole('button', {name: 'Download the table'});
    await button.click();
    await expect(page.getByRole('menu', {name: 'Download the table'}).getByRole('menuitem')).toHaveText([
        /Comma separated\s*CSV, international/,
        /Semicolon separated\s*CSV, European/,
        /Tab separated\s*TSV/
    ]);
    const save = async (choice: string) => {
        if (!await page.getByRole('menu', {name: 'Download the table'}).isVisible()) {
            await button.click();
        }
        const {name, content} = await download(page, choice);
        await expect(page.getByRole('menu', {name: 'Download the table'})).toBeHidden();
        return {name, lines: content.toString('utf8').trim().split('\n')};
    };

    const comma = await save('Comma separated, CSV, international');
    expect(comma.name).toBe('unipept_VVGLSTLPEIYEK_proteins_table.csv');
    expect(comma.lines[0]).toBe('uniprot accession,protein name,organism,ncbi taxon id,go terms,ec numbers,interpro entries');
    // All proteins, not only those of the page
    expect(comma.lines).toHaveLength(20);
    expect(comma.lines.join('\n')).toContain('EC:1.1.1.1');

    const tab = await save('Tab separated, TSV');
    expect(tab.name).toBe('unipept_VVGLSTLPEIYEK_proteins_table.tsv');
    expect(tab.lines[0]).toBe('uniprot accession\tprotein name\torganism\tncbi taxon id\tgo terms\tec numbers\tinterpro entries');
});

test('Single Peptide Analysis shows the EC number of a matched protein', async ({page}) => {
    await page.goto('/spa/AALTER?equate=true');

    const proteins = card(page, 'proteins');
    await proteins.getByLabel('Filter the matched proteins').fill('A0A318LRF2', {timeout: 60000});
    const row = proteins.locator('.ui-rows > li');
    await expect(row).toHaveCount(1);
    await expect(row.getByRole('img', {name: '1 EC number'})).toHaveText('EC 1');
    await row.getByRole('button', {name: 'Annotations of A0A318LRF2'}).click();
    await expect(row.getByRole('link', {name: 'EC:4.2.1.46'})).toHaveAttribute('href', /uniprot.*EC:4\.2\.1\.46$/);
});

test('Single Peptide Analysis reports a peptide without matches', async ({page}) => {
    await page.goto('/spa/MDGTEYIIVK?equate=true');
    await expect(page.getByText('Lowest common ancestor').first()).toBeVisible({timeout: 30000});

    await page.getByLabel('Peptide sequence').fill('AAAAAWWWWWK');
    await page.getByRole('button', {name: 'Search', exact: true}).click();

    await expect(page).toHaveURL(/.*\/spa\/AAAAAWWWWWK\?equate=true/);
    await expect(page.getByText('No UniProt entry contains AAAAAWWWWWK')).toBeVisible({timeout: 30000});
});

test('Single Peptide Analysis searches from a result page with Enter', async ({page}) => {
    await page.goto('/spa/MDGTEYIIVK?equate=true');
    await expect(page.getByText('Lowest common ancestor').first()).toBeVisible({timeout: 30000});

    await page.getByLabel('Peptide sequence').fill(' aalter ');
    await page.getByLabel('Peptide sequence').press('Enter');

    await expect(page).toHaveURL(/.*\/spa\/AALTER\?equate=true$/);
    // The new report names the limit of the API, which the first one does not reach
    await expect(page.getByText('Not all matched proteins')).toBeVisible({timeout: 60000});
});

test('Single Peptide Analysis analyses the peptide again when a setting changes on a result page', async ({page}) => {
    await page.goto('/spa/AALTER?equate=true&tryptic=true');
    await expect(page.getByText('Lowest common ancestor').first()).toBeVisible({timeout: 60000});
    await expect(page.getByText('more proteins than the limit')).toHaveCount(0);

    // The text in the field is not searched: the setting applies to the peptide that is shown
    await page.getByLabel('Peptide sequence').fill('MDGTEYIIVK');
    await page.getByText('Tryptic matches only', {exact: true}).click();

    await expect(page).toHaveURL(/.*\/spa\/AALTER\?equate=true$/);
    await expect(page.getByText('more proteins than the limit')).toBeVisible({timeout: 60000});
});

test('Single Peptide Analysis shows the warning about the limit of the API only with the result', async ({page}) => {
    // The InterPro names are the last data of the analysis; the functional data of the peptide is in before them
    const release = await hold(page, '**/private_api/interpros');
    const asked = page.waitForRequest('**/private_api/interpros', {timeout: 60000});
    await page.goto('/spa/AALTER?equate=true');
    await asked;

    const warning = page.getByText('Not all matched proteins');
    await expect(page.locator('.spa-search__progress')).toBeVisible();
    await expect(warning).toHaveCount(0);

    release();
    await expect(warning).toBeVisible({timeout: 30000});
    await expect(page.locator('.spa-search__progress')).toHaveCount(0);
    // Below the warning and the facts, a line separates the header from the cards
    const line = (await page.locator('.spa-report__divider').boundingBox())!;
    expect(line.y).toBeGreaterThan((await warning.boundingBox())!.y);
    expect(line.y).toBeLessThan((await page.locator('h2#taxonomy').boundingBox())!.y);
    expect((await page.locator('.ui-callout').boundingBox())!.width).toBeLessThanOrEqual(720);
});

test('Single Peptide Analysis disables the search and the settings while a peptide is analysed', async ({page}) => {
    const release = await hold(page, '**/api/v2/pept2prot*');
    await page.goto('/spa/VVGLSTLPEIYEK?equate=true');

    const field = page.getByLabel('Peptide sequence');
    const search = page.getByRole('button', {name: 'Search', exact: true});
    const settings = page.locator('.spa-search__settings .v-chip');
    await expect(page.locator('.spa-search__progress')).toBeVisible();
    await expect(search).toBeDisabled();
    await expect(settings).toHaveCount(2);
    for (const setting of await settings.all()) {
        await expect(setting).toBeDisabled();
    }
    // The field stays editable, but Enter does not start another search
    const height = (await field.boundingBox())!.height;
    await field.fill('AALTER');
    await field.press('Enter');
    // A setting keeps the focus of the keyboard, but does not change
    await settings.first().focus();
    await page.keyboard.press('Space');
    await expect(settings.first()).toHaveAttribute('aria-checked', 'true');
    await expect(page).toHaveURL(/.*\/spa\/VVGLSTLPEIYEK\?equate=true$/);

    release();
    await expect(page.locator('.spa-fact', {hasText: 'Annotated proteins'}).locator('dd')).toHaveText('19 of 19', {timeout: 30000});
    await expect(page.locator('.spa-search__progress')).toHaveCount(0);
    await expect(search).toBeEnabled();
    for (const setting of await settings.all()) {
        await expect(setting).toBeEnabled();
    }
    await expect(settings.first()).toBeFocused();
    expect((await field.boundingBox())!.height).toBe(height);
});

test('Single Peptide Analysis enlarges the QuickGO chart in a dialog', async ({page}) => {
    // A 1 x 1 PNG in the place of the charts of QuickGO.
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    const charts: string[] = [];
    await page.route('**/QuickGO/services/ontology/go/terms/**', route => {
        charts.push(route.request().url());
        return route.fulfill({status: 200, contentType: 'image/png', body: png});
    });
    await page.goto('/spa/VVGLSTLPEIYEK?equate=true');

    const thumb = page.getByRole('button', {name: 'Enlarge the QuickGO chart'});
    await expect(thumb.locator('img')).toBeVisible({timeout: 30000});
    expect(charts.every(url => url.endsWith('showKey=false'))).toBe(true);

    await thumb.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', {name: 'GO term chart'});
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', {name: 'Close'})).toBeFocused();
    await expect(dialog).toContainText(/Biological process · the (\d )?most frequent terms? and (their|its) ancestors/);
    await expect(dialog.locator('img')).toBeVisible();
    expect(charts.some(url => url.endsWith('showKey=true'))).toBe(true);

    const tags = dialog.locator('.spa-go-chart__term a');
    const count = await tags.count();
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThanOrEqual(3);
    const codes = await tags.allTextContents();
    codes.forEach(code => expect(code).toMatch(/^GO:\d{7}$/));
    await expect(dialog.getByRole('link', {name: 'Open in QuickGO'}))
        .toHaveAttribute('href', `https://www.ebi.ac.uk/QuickGO/annotations?goId=${codes.join(',')}`);
    // The GO codes are the links of the GO list of the page.
    await expect(tags.first()).toHaveClass(/ui-link/);

    // The download menu opens above the dialog with one choice; Escape closes the menu, and then the dialog.
    const button = dialog.getByRole('button', {name: 'Download as image'});
    await expect(button).toBeEnabled();
    await button.click();
    const menu = page.getByRole('menu', {name: 'Download as image'});
    await expect(menu.getByRole('menuitem')).toHaveText([/^PNG\s*1 × 1 pixels$/]);
    await fullyShown(page, menu);
    await expect(menu.getByRole('menuitem')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(dialog).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(thumb).toBeFocused();
});

test('Single Peptide Analysis fits the large QuickGO chart in the window', async ({page}) => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="1400"><rect width="600" height="1400"/></svg>';
    await page.route('**/QuickGO/services/ontology/go/terms/**', route => route.fulfill({status: 200, contentType: 'image/svg+xml', body: svg}));
    await page.setViewportSize({width: 1280, height: 900});
    await page.goto('/spa/VVGLSTLPEIYEK?equate=true');
    await page.getByRole('button', {name: 'Enlarge the QuickGO chart'}).click();

    const dialog = page.getByRole('dialog', {name: 'GO term chart'});
    const heightOfChart = async () => Math.round((await dialog.locator('img').boundingBox())!.height);
    const hidden = () => dialog.locator('.spa-go-chart__body').evaluate(body => body.scrollHeight - body.clientHeight);
    await expect(dialog.locator('img')).toBeVisible();

    // The dialog fills the window up to 16 px from its edges, less a few pixels of rounding, without a scroll.
    const space = async () => 900 - 2 * 16 - (await dialog.locator('.spa-go-chart__dialog').boundingBox())!.height;
    await expect.poll(space).toBeLessThan(5);
    expect(await space()).toBeGreaterThanOrEqual(0);
    expect(await hidden()).toBe(0);
    const height = await heightOfChart();

    // A lower window takes the difference from the chart only.
    await page.setViewportSize({width: 1280, height: 750});
    await expect.poll(async () => Math.abs(height - 150 - await heightOfChart())).toBeLessThan(5);
    expect(await hidden()).toBe(0);

    // In a very low window, the chart keeps 240 px and the content scrolls.
    await page.setViewportSize({width: 1280, height: 400});
    await expect.poll(heightOfChart).toBe(240);
    expect(await hidden()).toBeGreaterThan(0);
});

test('Single Peptide Analysis rejects an invalid sequence in the URL', async ({page}) => {
    await page.goto('/spa/abc1');

    await expect(page.getByText('This sequence is not a valid peptide')).toBeVisible();
});

test('Single Peptide Analysis names the cause of a failed analysis and tries again', async ({page}) => {
    const api = /\/(mpa|private_api|api\/v2)\//;
    await page.route(api, route => route.abort());
    await page.goto('/spa/VVGLSTLPEIYEK?equate=true');

    const callout = page.getByRole('alert');
    await expect(callout.getByText('No connection to the Unipept service')).toBeVisible({timeout: 30000});
    await expect(callout).toContainText('The analysis of VVGLSTLPEIYEK did not finish. Check your internet connection and try again.');
    await expect(callout.getByRole('link')).toHaveCount(0);

    // The raw error is in a closed disclosure
    const error = callout.locator('pre');
    await expect(error).toBeHidden();
    await callout.getByText('Technical details').click();
    await expect(error).toBeVisible();
    await expect(error).not.toBeEmpty();

    await page.unroute(api);
    await callout.getByRole('button', {name: 'Try again'}).click();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.locator('.spa-result')).toBeFocused();
    await expect(page.locator('.spa-fact', {hasText: 'Annotated proteins'}).locator('dd')).toHaveText('19 of 19', {timeout: 30000});
});

test('Single Peptide Analysis sends the tryptic setting in the URL', async ({page}) => {
    await page.goto('/spa');

    await page.getByLabel('Peptide sequence').fill('MDGTEYIIVK');
    await page.getByText('Tryptic matches only', {exact: true}).click();
    await expect(page).toHaveURL(/.*\/spa$/);
    await page.getByRole('button', {name: 'Search', exact: true}).click();

    await expect(page).toHaveURL(/.*\/spa\/MDGTEYIIVK\?equate=true&tryptic=true/);
    await expect(page.getByText('Lowest common ancestor').first()).toBeVisible({timeout: 30000});
});

test('Single Peptide Analysis shows what a report holds and the examples on its home page', async ({page}) => {
    await page.goto('/spa');

    await expect(page.getByText('Find the UniProt entries that contain a peptide, their taxonomy and their function.')).toBeVisible();
    await expect(page.getByLabel('Peptide sequence')).toBeFocused();
    const preview = page.locator('section', {has: page.getByRole('heading', {name: 'What you get'})});
    await expect(preview.getByRole('heading', {level: 3})).toHaveText(['Taxonomy', 'Function', 'Matched proteins']);
    await expect(preview.getByRole('link')).toHaveCount(0);

    // The focused, empty field shows no error when an example takes the focus away
    await expect(page.getByRole('link', {name: /VVGLSTLPEIYEK\s*specific/})).toHaveAttribute('href', /\/spa\/VVGLSTLPEIYEK\?equate=true$/);
    await page.getByRole('link', {name: /AALTER\s*broad/}).click();
    await expect(page).toHaveURL(/.*\/spa\/AALTER\?equate=true$/);
    await expect(page.getByLabel('Peptide sequence')).toHaveValue('AALTER');
    await expect(page.locator('.spa-search .v-input--error')).toHaveCount(0);
});

test('Single Peptide Analysis checks the sequence only on a search', async ({page}) => {
    await page.goto('/spa');
    const field = page.getByLabel('Peptide sequence');
    const error = page.locator('.spa-search .v-input--error');

    await field.fill('AB1');
    await field.blur();
    await expect(error).toHaveCount(0);

    await page.getByRole('button', {name: 'Search', exact: true}).click();
    await expect(page.getByText('Peptide can only consist of letters')).toBeVisible();
    await expect(page).toHaveURL(/.*\/spa$/);

    // An edit removes the error until the next search
    await field.fill('AB');
    await expect(error).toHaveCount(0);
    await field.press('Enter');
    await expect(page.getByText('Peptide should consist of 5 to 50 characters')).toBeVisible();

    // A sequence in the URL that is not a peptide shows its message, and no error in the field
    await page.goto('/spa/abc1');
    await expect(page.getByText('This sequence is not a valid peptide')).toBeVisible();
    await expect(error).toHaveCount(0);
});

test('Single Peptide Analysis keeps the search bar from the home page to a result and back', async ({page}) => {
    await page.goto('/spa');
    await expect(page.getByText('What you get')).toBeVisible();

    const bar = page.locator('.spa-search');
    await bar.evaluate(element => element.setAttribute('data-test-mark', 'home'));
    const {x, width} = (await bar.boundingBox())!;
    // About two thirds of the layout
    const layout = (await page.locator('.spa-layout').boundingBox())!.width;
    expect(width / layout).toBeGreaterThan(0.55);
    expect(width / layout).toBeLessThan(0.7);
    const title = page.locator('.spa-page__title');
    const place = await title.boundingBox();
    await page.getByLabel('Peptide sequence').fill('AALTER');
    await page.getByLabel('Peptide sequence').press('Enter');
    await expect(page).toHaveURL(/.*\/spa\/AALTER\?equate=true$/);

    // The peptide is analysed below the same search bar, with one announcement
    await expect(page.getByRole('status')).toHaveText('Analysing AALTER');
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(1);
    await expect(page.locator('.spa-search[data-test-mark="home"]')).toHaveCount(1);
    await expect(page.getByLabel('Peptide sequence')).toBeFocused();
    // The page title stays as the h1, and the lead folds away
    await expect(title).toHaveText('Single Peptide Analysis');
    await expect(page.getByRole('heading', {level: 1})).toHaveText('Single Peptide Analysis');
    await expect(page.getByText('Find the UniProt entries that contain a peptide')).toBeHidden();
    expect(await title.boundingBox()).toEqual(place);
    // The search bar has the same place on the left and the same width as on the start page
    expect((await bar.boundingBox())!.x).toBe(x);
    expect((await bar.boundingBox())!.width).toBe(width);

    await expect(page.locator('.spa-fact', {hasText: 'Organisms'}).locator('dd')).toHaveText(/\d/, {timeout: 60000});
    await expect(page.locator('.spa-report__loading')).toHaveCount(0);
    await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
    // One h1, the page title, and no heading with the peptide, which is in the search bar
    await expect(page.getByRole('heading', {level: 1})).toHaveText('Single Peptide Analysis');
    await expect(page.getByRole('heading', {name: 'AALTER', exact: true})).toHaveCount(0);
    await expect(page.locator('.ui-layout__toc')).toBeVisible();
    const toc = (await page.locator('.ui-layout__toc').boundingBox())!;
    expect(Math.abs(toc.y - (await title.boundingBox())!.y)).toBeLessThan(2);

    await page.goBack();
    await expect(page).toHaveURL(/.*\/spa$/);
    await expect(page.getByText('What you get')).toBeVisible();
    await expect(page.getByRole('heading', {name: 'Single Peptide Analysis'})).toBeVisible();
    await expect(page.locator('.spa-search[data-test-mark="home"]')).toHaveCount(1);
});

test('Single Peptide Analysis moves On this page into a menu in the bar below 1280 px', async ({page}) => {
    await page.setViewportSize({width: 1000, height: 900});
    // The last data of the analysis comes later, so that the test sees the page while it loads
    const release = await hold(page, '**/private_api/interpros');
    await page.goto('/spa/MDGTEYIIVK?equate=true');

    // The title has the same place while the peptide is analysed and with the result
    const title = page.locator('.spa-page__title');
    await expect(page.getByRole('status')).toHaveText('Analysing MDGTEYIIVK', {timeout: 30000});
    const loading = (await title.boundingBox())!.y;
    release();
    await expect(page.getByText('Lowest common ancestor').first()).toBeVisible({timeout: 30000});
    expect((await title.boundingBox())!.y).toBe(loading);

    // The bar is at the top of the page, above the title
    const top = (await page.locator('.ui-layout__bar').boundingBox())!;
    expect(top.y + top.height).toBeLessThanOrEqual((await title.boundingBox())!.y);

    await expect(page.locator('.ui-layout__toc')).toBeHidden();
    await page.locator('.ui-layout__bar-toc').click();
    const menu = page.locator('.ui-layout__toc-menu');
    await expect(menu).toBeVisible();
    await menu.getByRole('link', {name: 'Matched proteins'}).click();
    await expect(menu).toBeHidden();
    await expect(page).toHaveURL(/\/spa\/MDGTEYIIVK\?equate=true#proteins$/);

    // The heading is below the bar, not under it
    const bar = await page.locator('.ui-layout__bar').boundingBox();
    await expect.poll(async () => (await page.locator('#proteins').boundingBox())!.y).toBeGreaterThanOrEqual(bar!.y + bar!.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'no horizontal scroll').toBe(true);
});

test('Single Peptide Analysis goes back and forward between two reports', async ({page}) => {
    await page.goto('/spa/MDGTEYIIVK?equate=true');
    await expect(page.locator('h2#taxonomy')).toBeVisible({timeout: 30000});
    const field = page.getByLabel('Peptide sequence');
    const equate = page.getByRole('checkbox', {name: 'Equate I and L'});
    const entries = page.locator('dd').nth(1);
    const first = await entries.innerText();

    await nextReport(page, () => equate.click());
    await expect(page).toHaveURL(/equate=false/);
    await field.fill('VVGLSTLPEIYEK');
    await nextReport(page, () => field.press('Enter'));
    await expect(page).toHaveURL(/VVGLSTLPEIYEK\?equate=false/);

    await page.goBack();
    await page.goBack();
    await expect(field).toHaveValue('MDGTEYIIVK');
    await expect(equate).toHaveAttribute('aria-checked', 'true');
    await expect(entries).toHaveText(first, {timeout: 30000});

    await nextReport(page, () => page.goForward());
    await expect(equate).toHaveAttribute('aria-checked', 'false');
    await expect(field).toHaveValue('MDGTEYIIVK');
});

test('Single Peptide Analysis says that the service is busy when it answers so', async ({page}) => {
    await page.route('**/api/v2/pept2prot*', route => route.fulfill({status: 429, body: ''}));
    await page.goto('/spa/VVGLSTLPEIYEK?equate=true');

    await expect(page.getByRole('alert').locator('.custom-block-title')).toContainText('Too many requests', {timeout: 30000});
    await expect(page.locator('h2#taxonomy')).toHaveCount(0);
});

test('Single Peptide Analysis starts another search after going back during an analysis', async ({page}) => {
    await page.route('**/api/v2/pept2prot*', async route => {
        const request = route.request().url() + route.request().postData();
        // The analysis of AALTER never ends
        if (!request.includes('AALTER')) {
            await route.continue();
        }
    });
    await page.goto('/spa');
    const field = page.getByLabel('Peptide sequence');
    await field.fill('AALTER');
    await field.press('Enter');
    await expect(page.locator('.spa-search__progress')).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL('/spa');
    await expect(page.locator('.spa-search__progress')).toHaveCount(0);
    await expect(field).toHaveValue('');

    await field.fill('MDGTEYIIVK');
    await field.press('Enter');
    await expect(page.locator('h2#taxonomy')).toBeVisible({timeout: 30000});
    await expect(page).toHaveURL('/spa/MDGTEYIIVK?equate=true');
});

test('Single Peptide Analysis shows the GO terms when QuickGO cannot be reached', async ({page}) => {
    await page.route('**/QuickGO/services/ontology/go/terms/**', route => route.abort());
    await page.goto('/spa/VVGLSTLPEIYEK?equate=true');

    const go = card(page, 'go-terms');
    await expect(go.getByText('The QuickGO chart is not available')).toBeVisible({timeout: 30000});
    await expect(go.locator('.ui-row').first()).toBeVisible();
});

test('Single Peptide Analysis finds no match with I and L apart, and searches again with them equated', async ({page}) => {
    await page.goto('/spa');
    await page.getByLabel('Peptide sequence').fill('MDGTEYLLVK');
    await page.getByRole('checkbox', {name: 'Equate I and L'}).click();
    await page.getByRole('button', {name: 'Search', exact: true}).click();

    await expect(page).toHaveURL('/spa/MDGTEYLLVK?equate=false');
    await expect(page.getByText('No UniProt entry contains MDGTEYLLVK')).toBeVisible({timeout: 30000});

    await page.getByRole('link', {name: 'Search with I and L equated'}).click();
    await expect(page).toHaveURL('/spa/MDGTEYLLVK?equate=true');
    await expect(page.locator('h2#taxonomy')).toBeVisible({timeout: 30000});
    await expect(page.getByRole('checkbox', {name: 'Equate I and L'})).toBeChecked();
});
