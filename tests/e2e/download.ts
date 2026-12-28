import type {Download, Page} from '@playwright/test';

/** Takes the file system access API away, so that an export is a download that the test can read. */
export const saveAsDownload = (page: Page) => page.addInitScript(() => delete (window as {showSaveFilePicker?: unknown}).showSaveFilePicker);

/** The download that starts with a click on a choice of the open menu, with its content. */
export async function download(page: Page, choice: string | RegExp): Promise<{name: string, content: Buffer}> {
    const downloading: Promise<Download> = page.waitForEvent('download');
    await page.getByRole('menuitem', {name: choice}).click();
    const file = await downloading;
    const chunks: Buffer[] = [];
    for await (const chunk of await file.createReadStream()) {
        chunks.push(chunk as Buffer);
    }
    return {name: file.suggestedFilename(), content: Buffer.concat(chunks)};
}
