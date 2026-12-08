import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Auth } from './auth';

// inject() only works synchronously, so resolve dependencies before any await.
export const authGuard: CanActivateFn = async () => {
  const auth = inject(Auth);
  const router = inject(Router);
  await auth.whenReady();
  return auth.authenticated() ? true : router.createUrlTree(['/login']);
};

/** Keeps a signed-in user (or demo mode) off the login page. */
export const guestGuard: CanActivateFn = async () => {
  const auth = inject(Auth);
  const router = inject(Router);
  await auth.whenReady();
  return auth.requiresLogin && !auth.authenticated() ? true : router.createUrlTree(['/home']);
};
