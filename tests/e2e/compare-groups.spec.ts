import {test, expect} from './fixtures';
import {openProject} from './openProject';

test('Metaproteomics Analysis / Compare groups makes a report of two groups', async ({page}) => {
    test.setTimeout(300000);
    await openProject(page, 'two_groups');

    await page.getByRole('link', {name: 'Compare groups'}).click();

    await expect(page).toHaveURL(/\/mpa\/result\/study/);
    await expect(page.getByRole('heading', {name: 'Choose what to compare'})).toBeVisible();
    const report = page.getByRole('region', {name: 'Your report'});
    await expect(report.getByText('Enough samples for a test.')).toBeVisible();

    await report.getByRole('button', {name: 'Make the report'}).click();
    await expect(report.getByRole('heading', {name: 'What we found'})).toBeVisible({timeout: 120000});
    await expect(report.getByRole('row', {name: /^Families [1-9]/})).toBeVisible();

    await report.getByRole('link', {name: 'See who is there'}).click();
    await expect(page).toHaveURL(/\/mpa\/result\/study\/who/);
    const answer = page.getByRole('heading', {name: 'Who is there?'}).locator('+ p');
    await expect(answer).toHaveText(/[1-9]\d* species and [1-9]\d* famil(y|ies)\..* of all microbes\./);
    const species = page.getByRole('table').first();
    await species.getByRole('button', {pressed: false}).first().click();
    const name = await species.getByRole('button', {pressed: true}).innerText();
    await expect(page.getByRole('region', {name: 'Chosen species or family'}).getByRole('heading', {name})).toBeVisible();
    await page.getByRole('link', {name: 'Change the groups'}).click();

    // A group that is too small gets no test
    await page.getByRole('group', {name: 'First group'}).getByRole('checkbox', {name: 'Person 2'}).uncheck();
    await expect(report.getByText('A group of 2 samples is too small for a test.')).toBeVisible();
    await expect(report.getByText('Clear changes')).toBeHidden();
});
