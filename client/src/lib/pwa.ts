/** The installed app on a phone (Phase 2B, docs/adr/0022). */

/**
 * Whether this page came through Tailscale, that is, whether it is open on a
 * phone and not on the PC where Larnape runs. Only used for wording: who may do
 * what is decided by the server.
 */
export function isAwayFromPc(hostname = window.location.hostname): boolean {
  return hostname.endsWith('.ts.net');
}

/**
 * Lets the app open when the PC cannot be reached. Only in the built app: in
 * development, a saved page would hide the changes.
 */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Without it the app works the same, just not without the PC.
    });
  });
}
