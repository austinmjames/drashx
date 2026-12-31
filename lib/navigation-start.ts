const name = "dx:navigation-start";

export function announceNavigation(url: string) { window.dispatchEvent(new CustomEvent(name, { detail: url })); }

/** Calls back for every navigation that starts. It waits a moment, so the answer is not held back with the navigation itself. */
export function onNavigationStart(listener: (url: string) => void) {
  const heard = (event: Event) => { const url: unknown = (event as CustomEvent).detail; if (typeof url === "string") setTimeout(() => listener(url), 0); };
  window.addEventListener(name, heard);
  return () => window.removeEventListener(name, heard);
}
