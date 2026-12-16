import type { Routes } from '@angular/router';

import { TabsPage } from './tabs.page';

export const routes: Routes = [
  {
    path: 'tabs',
    component: TabsPage,
    children: [
      {
        path: 'log',
        loadComponent: () => import('../pages/log/log.page').then((m) => m.LogPage),
      },
      {
        path: 'log/sessions/new',
        loadComponent: () => import('../pages/session-new/session-new.page').then((m) => m.SessionNewPage),
      },
      {
        path: 'log/days/:date',
        loadComponent: () => import('../pages/day/day.page').then((m) => m.DayPage),
      },
      {
        path: 'log/sessions/:id',
        loadComponent: () => import('../pages/session-detail/session-detail.page').then((m) => m.SessionDetailPage),
      },
      {
        path: 'map',
        loadComponent: () => import('../pages/map/map.page').then((m) => m.MapPage),
      },
      {
        path: 'map/pin/:id',
        loadComponent: () => import('../pages/pin-editor/pin-editor.page').then((m) => m.PinEditorPage),
      },
      {
        path: 'profile',
        loadComponent: () => import('../pages/profile/profile.page').then((m) => m.ProfilePage),
      },
      {
        path: '',
        redirectTo: '/tabs/log',
        pathMatch: 'full',
      },
    ],
  },
  {
    path: '',
    redirectTo: '/tabs/log',
    pathMatch: 'full',
  },
];
