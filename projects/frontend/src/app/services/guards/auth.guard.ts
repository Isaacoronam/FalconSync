import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../auth.service';

export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.isAuthenticated()) {
    return router.createUrlTree(['/login'], {
      queryParams: { returnUrl: state.url },
    });
  }

  if (auth.mustChangePassword() && !state.url.startsWith('/cambiar-contrasena')) {
    return router.createUrlTree(['/cambiar-contrasena'], {
      queryParams: { returnUrl: state.url },
    });
  }

  return true;
};

export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return auth.isAdmin() ? true : router.createUrlTree(['/acceso-denegado']);
};

export const inspectorGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return auth.isInspector() ? true : router.createUrlTree(['/acceso-denegado']);
};

export const reportStaffGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return auth.canReadOwnReports()
    ? true
    : router.createUrlTree(['/acceso-denegado']);
};

export const evidenceContributorGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return auth.canContributeEvidence()
    ? true
    : router.createUrlTree(['/acceso-denegado']);
};

export const curatorGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return auth.canCuratePanoramas()
    ? true
    : router.createUrlTree(['/acceso-denegado']);
};

export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return auth.isAuthenticated() ? router.createUrlTree(['/']) : true;
};
