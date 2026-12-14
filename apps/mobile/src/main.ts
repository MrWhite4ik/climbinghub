import { provideHttpClient, withFetch } from '@angular/common/http';
import { inject, provideAppInitializer } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  RouteReuseStrategy,
  provideRouter,
  withComponentInputBinding,
  withPreloading,
  PreloadAllModules,
} from '@angular/router';
import { IonicRouteStrategy, provideIonicAngular } from '@ionic/angular';

import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';
import { UserSettingsService } from './app/core/user-settings.service';

bootstrapApplication(AppComponent, {
  providers: [
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    // One look on every platform: Ionic's iOS style (pill segments, inset lists, sheet modals).
    provideIonicAngular({ mode: 'ios' }),
    provideHttpClient(withFetch()),
    provideRouter(routes, withPreloading(PreloadAllModules), withComponentInputBinding()),
    // Load the user's settings in the background: start-up never waits for the API.
    provideAppInitializer(() => {
      void inject(UserSettingsService).load();
    }),
  ],
});
