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

    await report.getByRole('link', {name: 'See the report'}).click();
    await expect(page).toHaveURL(/\/mpa\/result\/study\/overview/);
    const result = (title: string) => page.getByRole('term').filter({hasText: title}).locator('+ dd');
    await expect(result('Pathways that change')).toHaveText(/^[1-9]\d*$/);
    const bars = page.getByRole('img', {name: /^Healthy: /});
    await expect(bars).toBeVisible();
    // The whole card is a link, also its picture
    await bars.click({force: true});
    await expect(page).toHaveURL(/\/mpa\/result\/study\/who/);

    await page.getByRole('link', {name: 'Overview'}).click();
    // And its arrow
    await page.locator('.overview-card').filter({hasText: 'What changed?'}).locator('.mdi-chevron-right').click({force: true});
    await expect(page).toHaveURL(/\/mpa\/result\/study\/changed/);
    await expect(result('Clear changes')).toHaveText(/^[1-9]\d*$/);
    const changes = page.getByRole('region', {name: 'Changes', exact: true}).getByRole('table');
    const size = changes.getByRole('heading', {name: 'How large is it?'});
    await expect(changes.getByRole('button', {name: /^Details of /}).first()).toBeVisible();
    await expect(size).toBeHidden();
    await changes.getByRole('button', {name: /^Details of /}).first().click();
    await expect(size).toBeVisible();
    await changes.getByRole('button', {name: /^Details of /, expanded: true}).click();
    await expect(size).toBeHidden();
    // A function that does not change can be found too
    const functions = page.getByRole('region', {name: 'All functions'});
    await functions.getByPlaceholder('Name or number').fill('2.7.7.6');
    await expect(functions.getByRole('rowheader')).toHaveText(/^DNA-directed RNA polymerase/);

    await page.getByRole('link', {name: 'Why did it change?'}).click();
    await expect(page).toHaveURL(/\/mpa\/result\/study\/why/);
    await expect(result('Pathways that change')).toHaveText(/^[1-9]\d*$/);
    const reasons = page.getByRole('table').last();
    await expect(reasons.getByRole('img', {name: /^how many there are: .* of every 100 proteins/}).first()).toBeVisible();
    await reasons.getByRole('button', {name: /^Details of /}).first().click();
    await expect(reasons.getByRole('heading', {name: 'Which reason is larger?'})).toBeVisible();
    await page.getByRole('button', {name: 'Families', exact: true}).click();
    await expect(reasons.getByRole('img', {name: /Bacteroidaceae: \+/}).first()).toBeVisible();

    await page.getByRole('link', {name: 'Who does what?'}).click();
    await expect(page).toHaveURL(/\/mpa\/result\/study\/makers/);
    await expect(result('Largest part of what was').first()).toHaveText(/ \d+% of it$/);
    const pathway = page.getByRole('row').nth(1).getByRole('button');
    const makers = page.getByRole('row').nth(2).getByRole('heading', {name: 'Who makes it'});
    await pathway.click();
    await expect(makers).toBeVisible();
    await pathway.click();
    await expect(makers).toBeHidden();
    await page.getByRole('button', {name: 'All pathways', exact: true}).click();
    await expect(page.getByRole('img', {name: /, (not )?clear$/}).first()).toBeVisible();
    await page.getByRole('button', {name: /^Rank/}).click();
    await page.getByRole('option', {name: 'Phylum', exact: true}).click();
    await expect(page.getByRole('columnheader', {name: 'Bacteroidota'})).toBeVisible();

    await page.getByRole('link', {name: 'Who is there?'}).click();
    await expect(page).toHaveURL(/\/mpa\/result\/study\/who/);
    await expect(result('Species').first()).toHaveText(/^[1-9]\d*$/);
    await expect(result('Families')).toHaveText(/^[1-9]\d*$/);
    const organisms = page.getByRole('region', {name: 'All organisms'});
    await organisms.getByRole('button', {name: /^Bacteroidota, /}).click();
    await organisms.getByRole('button', {name: /^Show its \d+ famil(y|ies) in the table$/}).click();
    await expect(page.getByRole('heading', {name: 'Microbes', exact: true})).toBeInViewport();
    await organisms.getByRole('button', {name: 'Sunburst', exact: true}).click();
    await expect(organisms.locator('.sunburst').getByText('Bacteria', {exact: true})).toBeVisible();
    const microbes = page.getByRole('region', {name: 'Microbes', exact: true}).getByRole('table').first();
    // No species of this phylum is known
    await expect(microbes.getByRole('columnheader', {name: 'Family', exact: true})).toBeVisible();
    await page.getByRole('button', {name: /^Rank/}).click();
    await page.getByRole('option', {name: 'Phylum'}).click();
    await microbes.getByRole('button', {name: 'Bacteroidota'}).click();
    await expect(microbes.getByRole('heading', {name: 'Which families are in it?'})).toBeVisible();
    await expect(microbes.getByRole('rowheader', {name: 'Bacteroidaceae'})).toBeVisible();
    await page.getByRole('button', {name: 'On this page'}).click();
    await page.getByRole('navigation', {name: 'On this page'}).getByRole('link', {name: 'Animals and plants'}).click();
    await expect(page).toHaveURL(/\/who#animals-and-plants$/);
    await expect(page.getByRole('heading', {name: 'Animals and plants'})).toBeInViewport();
    await page.getByRole('link', {name: 'Change the groups'}).click();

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
