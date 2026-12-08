import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guard';

export const routes: Routes = [
  { path: 'login', title: 'Sign in · Broke Book', canActivate: [guestGuard], loadComponent: () => import('./features/login/login').then((m) => m.Login) },
  {
    path: '',
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'home' },
      { path: 'home', title: 'Broke Book', loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard) },
      { path: 'emis', title: 'EMIs · Broke Book', loadComponent: () => import('./features/emis/emis').then((m) => m.Emis) },
      { path: 'emis/:id', title: 'EMI · Broke Book', loadComponent: () => import('./features/emis/emi-detail').then((m) => m.EmiDetail) },
      { path: 'loans', title: 'Loans · Broke Book', loadComponent: () => import('./features/loans/loans').then((m) => m.Loans) },
      { path: 'loans/:id', title: 'Loan · Broke Book', loadComponent: () => import('./features/emis/emi-detail').then((m) => m.EmiDetail) },
      { path: 'subscriptions', title: 'Subscriptions · Broke Book', loadComponent: () => import('./features/subscriptions/subscriptions').then((m) => m.Subscriptions) },
      { path: 'cards', title: 'Cards · Broke Book', loadComponent: () => import('./features/cards/cards').then((m) => m.Cards) },
      { path: 'calendar', title: 'Calendar · Broke Book', loadComponent: () => import('./features/calendar/calendar').then((m) => m.Calendar) },
    ],
  },
  { path: '**', redirectTo: 'home' },
];
