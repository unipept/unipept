import {test, expect} from './fixtures';
import {openProject} from './openProject';

for (const version of ['v6_3_4', 'v6_5_0']) {
    test(`Metaproteomics Analysis / Backwards compatibility works for a ${version.slice(1).replaceAll('_', '.')} project`, async ({page}) => {
        test.setTimeout(300000);

        await openProject(page, version);

        await expect(page.getByText('2065 unique peptides')).toBeVisible();
    });
}
