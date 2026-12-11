import { setupWorker } from "msw/browser";
import { handlers } from "./handlers";

/**
 * Starts the in-browser mock API (development and demo builds — see entry.client.tsx).
 */
export async function startMockWorker(): Promise<void> {
  const worker = setupWorker(...handlers);
  await worker.start({
    // Fonts, the app's own modules and HMR requests are not API calls.
    onUnhandledFrame: "bypass",
    quiet: true,
  });
  keepMockActive();
}

/**
 * The mock API runs inside a service worker, and browsers stop idle service workers: a
 * background tab, a sleeping laptop, a phone. The worker keeps its list of "pages I mock" in
 * memory only, so a restarted worker has an empty list and lets every request through to the
 * real network. On a static host that is a 405 for `PATCH /auth/me`, so the language switch
 * (and every other save) silently failed until the page was reloaded.
 *
 * MSW pings the worker every 5 s, but a background tab's timers are throttled, so the worker
 * can still be stopped. Re-sending the same activation message MSW sends at start (it is
 * idempotent, and wakes a stopped worker) whenever the page is about to be used puts the page
 * back on the list before its next request.
 */
function keepMockActive(): void {
  const activate = () => navigator.serviceWorker?.controller?.postMessage("MOCK_ACTIVATE");
  const events = ["visibilitychange", "pageshow", "focus", "online", "pointerdown", "keydown"];
  // Capture phase: runs before the click or key press that triggers the request.
  for (const name of events) window.addEventListener(name, activate, { capture: true });
  window.setInterval(activate, 5_000);
}
