import { ApplicationConfig, isDevMode, provideBrowserGlobalErrorListeners } from '@angular/core';
import { ActivatedRouteSnapshot, provideRouter, withComponentInputBinding, withViewTransitions } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { routes } from './app.routes';
import { navDirection } from './core/theme/nav-direction';

/** The path a router state points at, found by walking down from its root snapshot. */
function urlOf(root: ActivatedRouteSnapshot): string {
  const segments: string[] = [];
  let snapshot: ActivatedRouteSnapshot | null = root;
  while (snapshot) {
    segments.push(...snapshot.url.map((u) => u.path));
    snapshot = snapshot.firstChild;
  }
  return '/' + segments.join('/');
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withViewTransitions({
        // Tell the CSS which way to slide, for the length of this transition only.
        onViewTransitionCreated: ({ transition, from, to }) => {
          const root = document.documentElement;
          root.dataset['nav'] = navDirection(urlOf(from), urlOf(to)) === 'back' ? 'back' : 'forward';
          void transition.finished.finally(() => delete root.dataset['nav']);
        },
      }),
      withComponentInputBinding(),
    ),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
