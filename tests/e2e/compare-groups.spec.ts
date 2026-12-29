import {test, expect} from './fixtures';
import {download, saveAsDownload} from './download';
import {openProject} from './openProject';

test('Metaproteomics Analysis / Compare groups makes a report of two groups', async ({page}) => {
    test.setTimeout(300000);
    await saveAsDownload(page);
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

    await page.getByRole('link', {name: 'Which steps change?'}).click();
    await expect(page).toHaveURL(/\/mpa\/result\/study\/steps/);
    await expect(result('Steps that change')).toHaveText(/^\d+ of \d+$/);
    const step = page.getByRole('button', {name: /^\d+\.\d+\.\d+\.\d+/, pressed: false}).first();
    const enzyme = (await step.innerText()).split('\n')[0];
    await step.click();
    const chosenStep = page.getByRole('region', {name: 'Chosen step'});
    await expect(chosenStep.getByText(enzyme, {exact: true})).toBeVisible();
    await expect(chosenStep.getByRole('heading', {name: 'Who makes it'})).toBeVisible();
    // The file has shapes and texts that can be edited, and no part of the page itself
    const figure = page.getByRole('button', {name: 'Download the figure'});
    await figure.click();
    const drawing = await download(page, /^SVG/);
    expect(drawing.name).toMatch(/^unipept_map\d+_steps\.svg$/);
    expect(drawing.content.toString()).toContain(`>${enzyme}</text>`);
    expect(drawing.content.toString()).not.toContain('foreignObject');
    await chosenStep.getByRole('button', {name: 'Download the table'}).click();
    const table = await download(page, /^Tab separated/);
    expect(table.name).toBe(`unipept_${enzyme}_makers.tsv`);
    expect(table.content.toString().split('\n')[1].split('\t')[1]).toBe('family');
    await page.getByRole('button', {name: 'KEGG map', exact: true}).click();
    await expect(page.locator('.kegg-map svg')).toBeVisible();
    await figure.click();
    const map = await download(page, /^PNG, \d/);
    // The width of an image is in the header of the file
    expect(map.content.readUInt32BE(16)).toBeGreaterThan(500);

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
    // The names of a heatmap are beside the part that scrolls, at the height of their rows
    await page.getByRole('button', {name: 'Heatmap', exact: true}).click();
    const heatmap = page.locator('.sample-heatmap').first();
    await expect(heatmap).toBeVisible();
    const view = page.viewportSize()!;
    for (const width of [view.width, 420]) {
        await page.setViewportSize({...view, width});
        await expect.poll(() => heatmap.evaluate(element => {
            const middles = (selector: string) => [...element.querySelectorAll(selector)].map(part => {
                const {top, bottom} = part.getBoundingClientRect();
                return (top + bottom) / 2;
            });
            const rows = middles('tbody tr');
            const names = middles('.sample-heatmap__name');
            return names.length === rows.length && names.every((middle, i) => Math.abs(middle - rows[i]) < 1);
        }), `the names are next to their rows at ${width} px`).toBe(true);
    }
    await expect(heatmap.getByRole('region')).toHaveAttribute('data-fade', /right/);
    await expect(heatmap.getByRole('region')).toHaveCSS('overscroll-behavior-x', 'auto');
    await page.setViewportSize(view);
    await page.getByRole('button', {name: 'On this page'}).click();
    await page.getByRole('navigation', {name: 'On this page'}).getByRole('link', {name: 'Animals and plants'}).click();
    await expect(page).toHaveURL(/\/who#animals-and-plants$/);
    await expect(page.getByRole('heading', {name: 'Animals and plants'})).toBeInViewport();

    await page.getByRole('link', {name: 'How alike are the samples?'}).click();
    await expect(page).toHaveURL(/\/mpa\/result\/study\/alike/);
    await expect(result('Difference in species')).toHaveText(/^[\d.]+% ?between the groups, [\d.]+% within a group$/);
    await expect(result('Difference in pathways')).toHaveText(/^[\d.]+% ?between the groups, [\d.]+% within a group$/);
    await page.getByRole('button', {name: 'By pathways', exact: true}).click();
    await expect(page.getByRole('img', {name: /^Different groups: 9 pairs, middle value [\d.]+%$/})).toBeVisible();
    await page.getByRole('button', {name: 'Details of the effect of the groups'}).click();
    await expect(page.getByRole('heading', {name: 'Can it be chance?'})).toBeVisible();
    const pairs = page.getByRole('table').last();
    await expect(pairs.getByRole('row')).toHaveCount(7);
    // The names in this table stay in view, so it stops at its end without a bounce
    await page.setViewportSize({...view, width: 420});
    const box = page.locator('[data-still]').filter({has: pairs});
    await expect(box).toHaveAttribute('data-fade', /right/);
    await expect(box).toHaveCSS('overscroll-behavior-x', 'none');
    await page.setViewportSize(view);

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
