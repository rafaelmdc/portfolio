/** The one definition of the e2e ports, read by `playwright.config.ts` (which
    starts the servers) and by `fixture.ts` (which talks to the mocks). */
export const WEB_PORT = Number(process.env.WEB_PORT ?? 3100);
export const MOCK_PORT = Number(process.env.MOCK_PORT ?? 3101);
/** A second app + mock pair for the specs that switch fixture sets. */
export const DATA_WEB_PORT = Number(process.env.DATA_WEB_PORT ?? 3102);
export const DATA_MOCK_PORT = Number(process.env.DATA_MOCK_PORT ?? 3103);
