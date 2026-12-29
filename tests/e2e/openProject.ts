import type {Page} from '@playwright/test';
import {expect} from './fixtures';

/**
 * Opens a project of the resources, some of an older version of Unipept, and waits for the summary of its first sample.
 * The upgrade asks the Unipept API for all peptides in batches, one after the other, which can take more than 30 seconds
 * in WebKit on GitHub.
 */
export async function openProject(page: Page, name: string) {
    await page.goto('/mpa');
    await page.setInputFiles('input[accept=".unipept"]', `tests/e2e/resources/project_${name}.unipept`);

    const dialog = page.locator('.v-dialog', {hasText: 'Upload project'});
    await dialog.getByRole('button', {name: 'Upload project'}).click();

    await expect(page).toHaveURL(/\/mpa\/result\/single/, {timeout: 120000});
    await expect(page.getByText('Processing sample. Please wait...')).toBeHidden({timeout: 180000});
    await expect(page.getByText('Analysis summary')).toBeVisible({timeout: 60000});
}
