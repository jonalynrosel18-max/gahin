/** How long the opening animation stays, including its fade. */
export const SPLASH_MS = 2300

const started = Date.now()

/** Seconds until the opening animation starts to fade, so the page behind can wait for it. */
export const splashLeft = () => Math.max(0, 1900 - (Date.now() - started)) / 1000
