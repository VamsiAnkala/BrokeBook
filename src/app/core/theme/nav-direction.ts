/** Order of the main tabs. Used to decide which way a page slides when you change tab. */
export const TAB_PATHS = ['/home', '/emis', '/loans', '/subscriptions', '/cards'];

/** Higher means "further in". A detail page (e.g. /emis/123) ranks just after its tab; other pages rank last. */
export function navRank(url: string): number {
  const path = url.split(/[?#]/)[0];
  const tab = TAB_PATHS.findIndex((p) => path === p || path.startsWith(p + '/'));
  if (tab === -1) return 100;
  return tab * 10 + (path === TAB_PATHS[tab] ? 0 : 5);
}

export function navDirection(from: string, to: string): 'forward' | 'back' {
  return navRank(to) >= navRank(from) ? 'forward' : 'back';
}

/** True for the five main tab pages themselves (not their detail pages). */
export function isTabRoot(url: string): boolean {
  return TAB_PATHS.includes(url.split(/[?#]/)[0]);
}

/**
 * How the current navigation is being animated, shared between the router hook and the app shell.
 * A browser view transition makes the real page untappable while it runs (the dock included), so
 * switching between tabs uses a plain animation on the new page instead. View transitions are kept
 * only where the shared-card morph is worth it.
 */
export const motion = { direction: 'forward' as 'forward' | 'back', viaTransition: false };
