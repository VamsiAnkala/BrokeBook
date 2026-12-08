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
