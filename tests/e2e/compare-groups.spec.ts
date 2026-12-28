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

    await report.getByRole('link', {name: 'See the report'}).click();
    await expect(page).toHaveURL(/\/mpa\/result\/study\/overview/);
    const answer = (title: string) => page.getByRole('heading', {name: title}).locator('+ p');
    await expect(answer('Healthy compared with Ill')).toHaveText(/[1-9]\d* of the \d+ pathways changes? clearly\. .* of all microbes\./);
    const bars = page.getByRole('img', {name: /^Healthy: /});
    await expect(bars).toBeVisible();
    // The whole card is a link, also its picture
    await bars.click({force: true});
    await expect(page).toHaveURL(/\/mpa\/result\/study\/who/);

    await page.getByRole('link', {name: 'Overview'}).click();
    await page.getByRole('link', {name: 'What changed?'}).last().click();
    await expect(page).toHaveURL(/\/mpa\/result\/study\/changed/);
    await expect(answer('What changed?')).toHaveText(/[1-9]\d* clear changes?: .* go(es)? (up|down)\..* names for the same proteins together\./);
    const changes = page.getByRole('table').last();
    const size = changes.getByRole('heading', {name: 'How large is it?'});
    await expect(changes.getByRole('button', {name: /^Details of /}).first()).toBeVisible();
    await expect(size).toBeHidden();
    await changes.getByRole('button', {name: /^Details of /}).first().click();
    await expect(size).toBeVisible();
    await changes.getByRole('button', {name: /^Details of /, expanded: true}).click();
    await expect(size).toBeHidden();

    await page.getByRole('link', {name: 'Why did it change?'}).click();
    await expect(page).toHaveURL(/\/mpa\/result\/study\/why/);
    await expect(answer('Why did it change?')).toHaveText(/[1-9]\d* pathways? changes? clearly\. (There|In )/);
    const reasons = page.getByRole('table').last();
    await expect(reasons.getByRole('img', {name: /^how many there are: .* of every 100 proteins/}).first()).toBeVisible();
    await reasons.getByRole('button', {name: /^Details of /}).first().click();
    await expect(reasons.getByRole('heading', {name: 'Which reason is larger?'})).toBeVisible();
    await page.getByRole('button', {name: 'Families', exact: true}).click();
    await expect(reasons.getByRole('img', {name: /Bacteroidaceae: \+/}).first()).toBeVisible();

    await page.getByRole('link', {name: 'Who does what?'}).click();
    await expect(page).toHaveURL(/\/mpa\/result\/study\/makers/);
    await expect(answer('Who does what?')).toHaveText(/ (makes|made) \d+% of what was (added|lost)\./);
    const pathway = page.getByRole('row').nth(1).getByRole('button');
    const makers = page.getByRole('row').nth(2).getByRole('heading', {name: 'Who makes it'});
    await pathway.click();
    await expect(makers).toBeVisible();
    await pathway.click();
    await expect(makers).toBeHidden();
    await page.getByRole('button', {name: 'Largest pathways', exact: true}).click();
    await expect(page.getByRole('img', {name: /, (not )?clear$/}).first()).toBeVisible();

    await page.getByRole('link', {name: 'Which steps change?'}).click();
    await expect(page).toHaveURL(/\/mpa\/result\/study\/steps/);
    await expect(answer('Which steps change?')).toHaveText(/ of the protein of all microbes, .* of its \d+ steps changes? clearly\./);
    const step = page.getByRole('button', {name: /^\d+\.\d+\.\d+\.\d+/, pressed: false}).first();
    const enzyme = (await step.innerText()).split('\n')[0];
    await step.click();
    const chosenStep = page.getByRole('region', {name: 'Chosen step'});
    await expect(chosenStep.getByText(enzyme)).toBeVisible();
    await expect(chosenStep.getByRole('heading', {name: 'Who makes it'})).toBeVisible();
    await page.getByRole('button', {name: 'KEGG map', exact: true}).click();
    await expect(page.locator('.kegg-map img')).toBeVisible();

    await page.getByRole('link', {name: 'Who is there?'}).click();
    await expect(page).toHaveURL(/\/mpa\/result\/study\/who/);
    await expect(answer('Who is there?')).toHaveText(/[1-9]\d* species and [1-9]\d* famil(y|ies)\..* of all microbes\./);
    const microbes = page.getByRole('table').first();
    await expect(microbes.getByRole('columnheader', {name: 'Species'})).toBeVisible();
    await page.getByRole('button', {name: /^Rank/}).click();
    await page.getByRole('option', {name: 'Phylum'}).click();
    await microbes.getByRole('button', {name: 'Bacteroidota'}).click();
    await expect(microbes.getByRole('heading', {name: 'Its families'})).toBeVisible();
    await expect(microbes.getByRole('listitem').getByText('Bacteroidaceae')).toBeVisible();
    await page.getByRole('button', {name: 'On this page'}).click();
    await page.getByRole('navigation', {name: 'On this page'}).getByRole('link', {name: 'Animals and plants'}).click();
    await expect(page).toHaveURL(/\/who#animals-and-plants$/);
    await expect(page.getByRole('heading', {name: 'Animals and plants'})).toBeInViewport();

    await page.getByRole('link', {name: 'How alike are the samples?'}).click();
    await expect(page).toHaveURL(/\/mpa\/result\/study\/alike/);
    await expect(answer('How alike are the samples?')).toHaveText(/Samples of different groups differ \d+% in species, /);
    await page.getByRole('button', {name: 'By pathways', exact: true}).click();
    await expect(answer('How alike are the samples?')).toHaveText(/Samples of different groups differ \d+% in pathways, /);
    await expect(page.getByRole('img', {name: /^Different groups: 9 pairs, middle value \d+%$/})).toBeVisible();
    await page.getByRole('button', {name: 'Details of the effect of the groups'}).click();
    await expect(page.getByRole('heading', {name: 'Can it be chance?'})).toBeVisible();
    await expect(page.getByRole('table').last().getByRole('row')).toHaveCount(7);

    await page.getByRole('link', {name: 'Overview'}).click();
    await page.getByRole('link', {name: 'Ask your question'}).click();
    await expect(page).toHaveURL(/\/mpa\/result\/study\/question/);
    const answerToQuestion = page.getByRole('region', {name: 'The answer'});
    await expect(answerToQuestion).toHaveText('Your answer appears here.');
    await page.getByRole('button', {name: /^What do you want to know\?/}).click();
    await page.getByRole('option', {name: 'Is the family more or less common?'}).click();
    await page.getByRole('button', {name: 'Ask this question'}).click();
    await expect(answerToQuestion.getByText(/^Does the family \w+ differ\?$/)).toBeVisible();
    await expect(answerToQuestion.getByRole('heading', {name: /^(Yes, |We cannot say)/})).toBeVisible();
    await expect(page.getByRole('region', {name: 'Your questions'}).getByRole('listitem')).toHaveCount(1);
    await page.getByRole('link', {name: 'Change the groups'}).click();

    // A group that is too small gets no test
    await page.getByRole('group', {name: 'First group'}).getByRole('checkbox', {name: 'Person 2'}).uncheck();
    await expect(report.getByText('A group of 2 samples is too small for a test.')).toBeVisible();
    await expect(report.getByText('Clear changes')).toBeHidden();
});
