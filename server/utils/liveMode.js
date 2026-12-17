/**
 * LIVE_MODE: where BexSign gets its sign-ins from.
 *
 *   LIVE_MODE=true   (the live server) BexSign has no sign-in of its own. People open it from BexSync with their
 *                    company account, so the password form and the local development sign-in are refused.
 *   LIVE_MODE=false  (a developer's computer) the local development sign-in is shown and works.
 *
 * The sign-in page shows one of the two, never both, and asks `GET /api/auth/mode` which of them it is. The
 * server refuses the password routes on its own as well, so turning the flag on is enough to close them: a page
 * left open in a browser, a saved bookmark or a direct call cannot sign in around it.
 *
 * Unset counts as false, so a checkout with no LIVE_MODE in server/.env keeps working for development.
 */
const isLiveMode = () => String(process.env.LIVE_MODE || '').trim().toLowerCase() === 'true';

/** What a refused password sign-in tells the person, and what the live sign-in page says. */
const LIVE_SIGN_IN_TITLE = 'Sign in from BexSync';
const LIVE_SIGN_IN_MESSAGE = 'BexSign does not have a separate login. Open BexSign from BexSync to continue with your company account.';

module.exports = { isLiveMode, LIVE_SIGN_IN_TITLE, LIVE_SIGN_IN_MESSAGE };
