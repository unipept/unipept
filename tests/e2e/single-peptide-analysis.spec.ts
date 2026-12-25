import {test, expect} from './fixtures';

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
    await expect(page.locator('.spa-fact', {hasText: 'Annotated proteins'}).locator('dd')).toHaveText('19 of 19');
    const lineage = page.getByRole('list', {name: 'Lineage'});
    await expect(lineage.getByRole('listitem').filter({hasText: 'family · LCA'})).toContainText('Saccharomycetaceae');
    await expect(lineage.getByRole('link', {name: /5 genera/})).toBeVisible();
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
    await expect(page.locator('.spa-fact', {hasText: 'Organisms'}).locator('dd')).toHaveText(/\d/, {timeout: 60000});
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
    let release = () => {};
    const held = new Promise<void>(resolve => release = resolve);
    await page.route('**/private_api/interpros', async route => {
        await held;
        await route.continue();
    });
    const asked = page.waitForRequest('**/private_api/interpros', {timeout: 60000});
    await page.goto('/spa/AALTER?equate=true');
    await asked;

    const warning = page.getByText('Not all matched proteins');
    await expect(page.locator('.spa-search__progress')).toBeVisible();
    await expect(warning).toHaveCount(0);

    release();
    await expect(warning).toBeVisible({timeout: 30000});
    await expect(page.locator('.spa-search__progress')).toHaveCount(0);
    expect((await page.locator('.docs-callout').boundingBox())!.width).toBeLessThanOrEqual(720);
});

test('Single Peptide Analysis disables the search and the settings while a peptide is analysed', async ({page}) => {
    let release = () => {};
    const held = new Promise<void>(resolve => release = resolve);
    await page.route('**/api/v2/pept2prot*', async route => {
        await held;
        await route.continue();
    });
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
    await field.focus();
    await page.keyboard.press('Backspace');
    await expect(field).toHaveValue('AB');
    await expect(error).toHaveCount(0);
    await page.keyboard.press('Enter');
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

    await page.goBack();
    await expect(page).toHaveURL(/.*\/spa$/);
    await expect(page.getByText('What you get')).toBeVisible();
    await expect(page.getByRole('heading', {name: 'Single Peptide Analysis'})).toBeVisible();
    await expect(page.locator('.spa-search[data-test-mark="home"]')).toHaveCount(1);
});
