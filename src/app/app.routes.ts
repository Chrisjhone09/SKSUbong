import { Routes } from '@angular/router';
import { authGuard, entryGuard, guestGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  {
    path: 'sign-in',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/sign-in.component').then((component) => component.SignInComponent),
    title: 'Sign in · SK-SUbong',
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register.component').then((component) => component.RegisterComponent),
    title: 'Register · SK-SUbong',
  },
  {
    path: 'forgot-password',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/forgot-password.component').then((component) => component.ForgotPasswordComponent),
    title: 'Forgot password · SK-SUbong',
  },
  {
    path: 'reset-password',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/reset-password.component').then((component) => component.ResetPasswordComponent),
    title: 'Reset password · SK-SUbong',
  },
  {
    path: 'register/:role',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register.component').then((component) => component.RegisterComponent),
    title: 'Register · SK-SUbong',
  },
  {
    path: 'workspace/Profile/:id',
    data: { page: 'Profile' },
    canActivate: [authGuard],
    loadComponent: () => import('./features/workspace/workspace-page.component').then(component => component.WorkspacePage),
    title: 'Profile · SK-SUbong',
  },
  {
    path: 'workspace/user-details/:id',
    canActivate: [authGuard],
    loadComponent: () => import('./features/workspace/user-details.component').then((component) => component.UserDetailsComponent),
    title: 'User details · SK-SUbong',
  },
  {
    path: 'workspace/Post/:id',
    data: { page: 'Post' },
    canActivate: [authGuard],
    loadComponent: () => import('./features/workspace/workspace-page.component').then(component => component.WorkspacePage),
    title: 'Post · SK-SUbong',
  },
  {
    path: 'workspace/:page',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/workspace/workspace-page.component').then(
        (component) => component.WorkspacePage,
      ),
    title: 'Workspace · SK-SUbong',
  },
  { path: '', pathMatch: 'full', canActivate: [entryGuard], children: [] },
  { path: '**', redirectTo: '' },
];
