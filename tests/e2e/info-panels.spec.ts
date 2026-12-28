import type {Route} from '@playwright/test';
import {test, expect} from './fixtures';
import {openProject} from './openProject';

const PEPT2DATA = /\/mpa\/pept2/;
const PATHWAYPILOT = 'https://pathwaypilot.ugent.be/**';

/** The website does not send a refused request again, as it does with one that got lost. */
const refuse = (route: Route) => route.fulfill({status: 400, headers: {'access-control-allow-origin': '*'}});

test('Metaproteomics Analysis / A failed sample shows its error and can be analysed again', async ({page}) => {
    await page.route(PEPT2DATA, refuse);

    await page.goto('/mpa');
    await page.locator('textarea').first().fill('AALTER\nTTTVPWLELR');
    await page.getByText('Analyze', {exact: true}).click();

    const failure = page.getByRole('alert').filter({hasText: 'An error occurred while analysing this sample'});
    await expect(failure).toBeVisible({timeout: 60000});
    await expect(failure.locator('pre')).toBeHidden();
    await failure.getByText('Technical details').click();
    await expect(failure.locator('pre')).toContainText('Error');

    await page.unroute(PEPT2DATA);
    await failure.getByRole('button', {name: 'Reanalyse sample'}).click();
    await expect(page.getByText('Analysis up-to-date')).toBeVisible({timeout: 60000});
    await expect(failure).toBeHidden();

    // The panel of a quick analysis offers to keep it as a project
    await page.getByText('You are currently in demo mode').getByRole('button', {name: 'here'}).press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
});

test('Metaproteomics Analysis / Failed samples of a comparison can be analysed again', async ({page}) => {
    test.setTimeout(180000);
    await page.route(PEPT2DATA, refuse);

    await page.goto('/mpa');
    await page.getByText('Select a demo project').click();
    await page.locator('.v-dialog .v-row .v-card', {hasText: 'Human Gut'}).getByText('Load project').click();
    await expect(page.getByText('An error occurred while analysing this sample')).toBeVisible({timeout: 60000});

    await page.locator('a[href$="/compare"]').click();
    await expect(page.getByText('Not enough samples selected')).toBeVisible();
    await page.getByText('Sample 8').click();
    const failure = page.getByRole('alert').filter({hasText: 'An error occurred during the analysis of one or more samples'});
    await expect(failure).toBeVisible({timeout: 30000});

    await page.unroute(PEPT2DATA);
    await failure.getByRole('button', {name: 'Reanalyse failed samples'}).click();
    await expect(page.getByRole('main').getByText('Comparative analysis', {exact: true})).toBeVisible({timeout: 120000});
    await expect(failure).toBeHidden();
});

test('Metaproteomics Analysis / An outdated analysis can be started again, and pathways load after a failure', async ({page}) => {
    test.setTimeout(300000);
    await page.route(PATHWAYPILOT, route => route.abort());

    await openProject(page, 'v6_3_4');
    await expect(page.getByText('Analysis outdated')).toBeVisible({timeout: 60000});

    await page.getByRole('tab', {name: /PathwayPilot/}).click();
    const failure = page.getByRole('alert').filter({hasText: 'Failed to load pathway data'});
    await expect(failure).toBeVisible({timeout: 30000});
    await page.unroute(PATHWAYPILOT);
    await failure.getByRole('button', {name: 'Try again'}).click();
    await expect(page.getByText('map01100')).toBeVisible({timeout: 60000});
    await expect(failure).toBeHidden();

    // The picture of a pathway comes from the same server
    await page.route(PATHWAYPILOT, route => route.abort());
    await page.getByText('map01100').click();
    const pictureFailure = page.getByRole('alert').filter({hasText: 'Failed to load pathway visualization'});
    await expect(pictureFailure).toBeVisible({timeout: 30000});
    await page.unroute(PATHWAYPILOT);
    await pictureFailure.getByRole('button', {name: 'Try again'}).click();
    await expect(page.locator('.pathway-wrapper img').first()).toBeVisible({timeout: 60000});
    await expect(pictureFailure).toBeHidden();

    await page.getByRole('button', {name: 'Restart analysis'}).click();
    await expect(page.getByText('Analysis up-to-date')).toBeVisible({timeout: 60000});
    await expect(page.getByText('Analysis outdated')).toBeHidden();
});
