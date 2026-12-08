import { ApplicationConfig, isDevMode, provideBrowserGlobalErrorListeners } from '@angular/core';
import { ActivatedRouteSnapshot, provideRouter, withComponentInputBinding, withViewTransitions } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { routes } from './app.routes';
import { isTabRoot, motion, navDirection } from './core/theme/nav-direction';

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
        onViewTransitionCreated: ({ transition, from, to }) => {
          const fromUrl = urlOf(from);
          const toUrl = urlOf(to);
          motion.direction = navDirection(fromUrl, toUrl);

          // Tab to tab: skip the browser transition. It would freeze the page (and the dock) for its duration;
          // the app shell plays a quick plain animation on the new page instead.
          if (isTabRoot(fromUrl) && isTabRoot(toUrl)) {
            // (In dev mode Angular logs the resulting "Transition was skipped" AbortError; it is expected.)
            transition.skipTransition();
            return;
          }

          // Anything else (e.g. opening an EMI from its card) keeps the shared-element morph.
          motion.viaTransition = true;
          const root = document.documentElement;
          root.dataset['nav'] = motion.direction === 'back' ? 'back' : 'forward';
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
