import { Routes } from '@angular/router';
import { adminGuard, dashboardExitGuard, guestGuard, onboardingGuard, workspaceGuard } from './services/auth.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/landing.component').then(m => m.LandingComponent)
  },
  {
    path: 'auth',
    loadComponent: () => import('./pages/auth.component').then(m => m.AuthComponent),
    canActivate: [guestGuard]
  },
  {
    path: 'onboarding',
    loadComponent: () => import('./pages/onboarding.component').then(m => m.OnboardingComponent),
    canActivate: [onboardingGuard]
  },
  { path: 'login', redirectTo: 'auth', pathMatch: 'full' },
  { path: 'signup', redirectTo: 'auth', pathMatch: 'full' },
  {
    path: 'privacy',
    loadComponent: () => import('./pages/legal.component').then(m => m.LegalComponent),
    data: { legalTab: 'privacy' }
  },
  {
    path: 'terms',
    loadComponent: () => import('./pages/legal.component').then(m => m.LegalComponent),
    data: { legalTab: 'terms' }
  },
  {
    path: 'legal',
    loadComponent: () => import('./pages/legal.component').then(m => m.LegalComponent)
  },
  {
    path: 'report/:token',
    loadComponent: () => import('./pages/public-report.component').then(m => m.PublicReportComponent)
  },
  {
    path: 'share-target',
    loadComponent: () => import('./pages/share-target.component').then(m => m.ShareTargetComponent)
  },
  {
    path: 'admin',
    loadComponent: () => import('./pages/admin-onboarding.component').then(m => m.AdminOnboardingComponent),
    canActivate: [adminGuard],
    canDeactivate: [dashboardExitGuard]
  },
  {
    path: 'admin/brands',
    loadComponent: () => import('./pages/admin-onboarding.component').then(m => m.AdminOnboardingComponent),
    canActivate: [adminGuard],
    canDeactivate: [dashboardExitGuard]
  },
  {
    path: 'admin/brands/:id',
    loadComponent: () => import('./pages/admin-brand-details.component').then(m => m.AdminBrandDetailsComponent),
    canActivate: [adminGuard],
    canDeactivate: [dashboardExitGuard]
  },
  {
    path: 'admin/agencies',
    loadComponent: () => import('./pages/admin-onboarding.component').then(m => m.AdminOnboardingComponent),
    canActivate: [adminGuard],
    canDeactivate: [dashboardExitGuard]
  },
  {
    path: 'admin/agencies/:id',
    loadComponent: () => import('./pages/admin-agency-details.component').then(m => m.AdminAgencyDetailsComponent),
    canActivate: [adminGuard],
    canDeactivate: [dashboardExitGuard]
  },
  {
    path: 'workspace',
    loadComponent: () => import('./pages/workspace.component').then(m => m.WorkspaceComponent),
    canActivate: [workspaceGuard],
    canDeactivate: [dashboardExitGuard]
  },
  { path: 'agency', redirectTo: 'workspace', pathMatch: 'full' },
  {
    path: '404',
    loadComponent: () => import('./pages/not-found.component').then(m => m.NotFoundComponent)
  },
  {
    path: '**',
    loadComponent: () => import('./pages/not-found.component').then(m => m.NotFoundComponent)
  }
];
