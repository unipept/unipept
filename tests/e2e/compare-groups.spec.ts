import {test, expect} from './fixtures';
import {openProject} from './openProject';

test('Metaproteomics Analysis / Compare groups makes a report of two groups', async ({page}) => {
    test.setTimeout(300000);
    await openProject(page, 'two_groups');

    await page.getByRole('link', {name: 'Compare groups'}).click();

    await expect(page).toHaveURL(/\/mpa\/result\/study/);
    await expect(page.getByRole('heading', {name: 'Choose what to compare'})).toBeVisible();
    const report = page.getByRole('region', {name: 'The two groups'});
    await expect(report.getByText('Enough samples for a test.')).toBeVisible();

    await report.getByRole('button', {name: 'Make the report'}).click();
    await expect(report.getByRole('heading', {name: 'What we found'})).toBeVisible({timeout: 120000});
    await expect(report.getByText(/^\s*\d+ species and\s+[1-9]\d* famil(y|ies)\s*$/)).toBeVisible();

    // A group that is too small gets no test
    await page.getByRole('button', {name: 'Leave out samples, or combine them'}).click();
    const samples = page.getByRole('group', {name: 'Samples of Healthy'});
    await samples.getByRole('checkbox', {name: 'Person 2'}).uncheck();
    await expect(report.getByText('A group of 2 samples is too small for a test.')).toBeVisible();

    // Two samples of the same person count as one
    await samples.getByRole('checkbox', {name: 'Person 2'}).check();
    await page.getByRole('checkbox', {name: 'Some samples come from the same person or culture'}).check();
    for (const person of ['Person 1', 'Person 2']) {
        await samples.getByRole('button', {name: `Person or culture of ${person}`}).click();
        await page.getByRole('listbox', {name: `Person or culture of ${person}`})
            .getByRole('option', {name: 'Person or culture 1'}).click();
    }
    await expect(page.getByText('3 samples, counted as 2')).toBeVisible();
    await expect(report.getByText('A group of 2 samples is too small for a test.')).toBeVisible();
});
