import { inject } from '@angular/core';
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { I18nService } from '../i18n/i18n.service';

export const jwtInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const token = auth.token();
  const language = inject(I18nService).lang();

  req = req.clone({
    setHeaders: {
      'Accept-Language': language,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      // 401 hors login = session expiree ou jeton invalide : deconnexion propre
      // (le backend repond 401 via RestAuthenticationEntryPoint).
      if (error.status === 401 && !req.url.includes('/auth/login')) {
        auth.logout();
      }
      return throwError(() => error);
    }),
  );
};
