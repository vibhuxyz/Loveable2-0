const LAST_RELOAD_KEY = "appwright:stale-build-reload-at";
const RELOAD_COOLDOWN_MS = 10_000;

export function reloadOnStaleBuild(): void {
  window.addEventListener("vite:preloadError", () => {
    const now = Date.now();
    const lastReloadAt = Number(sessionStorage.getItem(LAST_RELOAD_KEY));
    if (now - lastReloadAt < RELOAD_COOLDOWN_MS) return;
    sessionStorage.setItem(LAST_RELOAD_KEY, String(now));
    window.location.reload();
  });
}
