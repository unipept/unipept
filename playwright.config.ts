import {defineConfig, devices} from '@playwright/test';

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
    testDir: './tests/e2e',
    /* Maximum time one test can run for. */
    timeout: 120 * 1000,
    /* Run tests in files in parallel */
    fullyParallel: true,
    /* Fail the build on CI if you accidentally left test.only in the source code. */
    forbidOnly: !!process.env.CI,
    /* Retry on CI only */
    retries: process.env.CI ? 2 : 0,
    workers: 4,
    /* Reporter to use. See https://playwright.dev/docs/test-reporters */
    reporter: process.env.CI ? [['github'], ['html', {open: 'never'}]] : 'html',
    /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
    use: {
        /* Base URL to use in actions like `await page.goto('/')`. */
        baseURL: 'http://localhost:4173',

        /* Keep the trace of a failed test. See https://playwright.dev/docs/trace-viewer */
        trace: 'retain-on-failure',
    },

    /* Configure projects for major browsers */
    projects: [
        {
            name: 'chromium',
            use: {...devices['Desktop Chrome']},
        },
        {
            name: 'firefox',
            use: {...devices['Desktop Firefox']},
        },
        {
            // The engine of Safari
            name: 'webkit',
            use: {...devices['Desktop Safari']},
        }
    ],

    /* Run your local dev server before starting the tests */
    webServer: {
        command: process.env.CI ? 'CI= yarn build --mode ci && CI= yarn preview --port 4173 --mode ci' : 'CI= yarn build && CI= yarn preview --port 4173',
        port: 4173,
        reuseExistingServer: !process.env.CI,
        timeout: 120 * 1000,
    },
});
