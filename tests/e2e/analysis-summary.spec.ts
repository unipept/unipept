import {test, expect} from './fixtures';
import {openProject} from './openProject';

test('Metaproteomics Analysis / A peptide in the summary table opens its single peptide analysis', async ({page, context}) => {
    test.setTimeout(300000);

    await openProject(page, 'v6_3_4');

    const peptideLink = page.locator('.v-data-table tbody tr a.cursor-pointer').first();
    await expect(peptideLink).toBeVisible({timeout: 30000});
    const peptide = (await peptideLink.textContent())!.trim();

    const [spaPage] = await Promise.all([
        context.waitForEvent('page', {timeout: 10000}),
        peptideLink.click()
    ]);

    await expect(spaPage).toHaveURL(new RegExp(`/spa/${peptide}\\?equate=true$`));
    await expect(spaPage.getByText('Lowest common ancestor').first()).toBeVisible({timeout: 60000});
});
