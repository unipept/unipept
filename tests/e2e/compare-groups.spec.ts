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

    // A group that is too small gets no test
    await page.getByRole('group', {name: 'First group'}).getByRole('checkbox', {name: 'Person 2'}).uncheck();
    await expect(report.getByText('A group of 2 samples is too small for a test.')).toBeVisible();
    await expect(report.getByText('Clear changes')).toBeHidden();
});
