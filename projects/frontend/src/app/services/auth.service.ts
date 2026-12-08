import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import {
  Observable,
  catchError,
  finalize,
  firstValueFrom,
  map,
  shareReplay,
  tap,
  throwError,
  timeout,
} from 'rxjs';
import { environment } from '../../environments/environment';
import {
  AuthSessionResponse,
  AuthUser,
  ChangePasswordPayload,
  ConsentPayload,
  ConsentSessionResponse,
  DeleteAccountPayload,
  LoginPayload,
  RegisterPayload,
  RegisterResponse,
  UserRole,
  VerifyEmailResponse,
} from '../models/auth.model';
import { LegalService } from './legal.service';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly legal = inject(LegalService);
  private readonly authUrl = `${environment.apiUrl}/auth`;

  private readonly accessTokenState = signal<string | null>(null);
  private readonly currentUserState = signal<AuthUser | null>(null);
  private refreshInFlight: Observable<AuthSessionResponse> | null = null;

  readonly accessToken = this.accessTokenState.asReadonly();
  readonly currentUser = this.currentUserState.asReadonly();
  readonly isAuthenticated = computed(
    () => this.accessTokenState() !== null && this.currentUserState() !== null,
  );
  readonly isAdmin = computed(() => this.currentUserState()?.role === 'admin');
  readonly isHistorian = computed(() => this.currentUserState()?.role === 'historian');
  readonly isInspector = computed(() => this.currentUserState()?.role === 'inspector');
  readonly canCreateReport = computed(() =>
    ['historian', 'inspector', 'admin'].includes(this.currentUserState()?.role ?? ''),
  );
  readonly canReadOwnReports = computed(() =>
    ['historian', 'inspector', 'admin'].includes(this.currentUserState()?.role ?? ''),
  );
  readonly canContributeEvidence = computed(() => this.currentUserState()?.role === 'user');
  readonly canAttachReportEvidence = computed(() =>
    ['historian', 'inspector', 'admin'].includes(this.currentUserState()?.role ?? ''),
  );
  readonly canTriageReports = computed(() => this.currentUserState()?.role === 'inspector');
  readonly canInspect = computed(() => this.currentUserState()?.role === 'inspector');
  readonly canUploadEvidence = computed(() => this.currentUserState()?.role === 'inspector');
  readonly canDeleteReports = computed(() => this.currentUserState()?.role === 'admin');
  readonly canUseTechnicalAssistant = computed(() =>
    ['historian', 'inspector', 'admin'].includes(this.currentUserState()?.role ?? ''),
  );
  readonly canManagePanoramas = computed(() => this.currentUserState()?.role === 'admin');
  readonly canEditAssets = computed(() => this.currentUserState()?.role === 'admin');
  readonly canEditContent = computed(() => this.currentUserState()?.role === 'historian');
  readonly canReviewContent = computed(() => this.currentUserState()?.role === 'historian');
  readonly mustChangePassword = computed(
    () => this.currentUserState()?.mustChangePassword === true,
  );

  initialize(): Promise<void> {
    return firstValueFrom(this.refresh().pipe(timeout(12_000)))
      .then(() => undefined)
      .catch(() => this.clearSession());
  }

  login(payload: LoginPayload): Observable<AuthUser> {
    return this.http
      .post<AuthSessionResponse>(`${this.authUrl}/login`, payload, {
        withCredentials: true,
      })
      .pipe(
        tap((response) => this.applySession(response)),
        map((response) => response.data.user),
      );
  }

  register(payload: RegisterPayload): Observable<RegisterResponse> {
    return this.http.post<RegisterResponse>(`${this.authUrl}/register`, payload, {
      withCredentials: true,
    });
  }

  resendVerification(email: string): Observable<{ data: { accepted: boolean } }> {
    return this.http.post<{ data: { accepted: boolean } }>(
      `${this.authUrl}/resend-verification`,
      { email },
      { withCredentials: true },
    );
  }

  verifyEmail(token: string): Observable<VerifyEmailResponse> {
    return this.http.post<VerifyEmailResponse>(
      `${this.authUrl}/verify-email`,
      { token },
      { withCredentials: true },
    );
  }

  consent(payload: ConsentPayload): Observable<AuthUser> {
    return this.http
      .post<ConsentSessionResponse>(`${this.authUrl}/consent`, payload, {
        withCredentials: true,
      })
      .pipe(
        tap((response) => this.applySession(response)),
        map((response) => response.data.user),
      );
  }

  refresh(): Observable<AuthSessionResponse> {
    if (!this.refreshInFlight) {
      this.refreshInFlight = this.http
        .post<AuthSessionResponse>(`${this.authUrl}/refresh`, {}, { withCredentials: true })
        .pipe(
          tap((response) => this.applySession(response)),
          catchError((error: unknown) => {
            this.clearSession();
            return throwError(() => error);
          }),
          finalize(() => {
            this.refreshInFlight = null;
          }),
          shareReplay({ bufferSize: 1, refCount: false }),
        );
    }

    return this.refreshInFlight;
  }

  logout(): Observable<void> {
    return this.http
      .post<void>(`${this.authUrl}/logout`, {}, { withCredentials: true })
      .pipe(finalize(() => this.clearSession()));
  }

  changePassword(payload: ChangePasswordPayload): Observable<AuthUser> {
    return this.http
      .post<AuthSessionResponse>(`${this.authUrl}/change-password`, payload, {
        withCredentials: true,
      })
      .pipe(
        tap((response) => this.applySession(response)),
        map((response) => response.data.user),
      );
  }

  deleteAccount(payload: DeleteAccountPayload): Observable<void> {
    return this.http
      .post<void>(`${this.authUrl}/delete-account`, payload, {
        withCredentials: true,
      })
      .pipe(tap(() => this.clearSession()));
  }

  hasAnyRole(...roles: UserRole[]): boolean {
    const role = this.currentUserState()?.role;
    return role !== undefined && roles.includes(role);
  }

  updateCurrentUser(patch: Partial<Pick<AuthUser, 'name' | 'surname' | 'username'>>): void {
    this.currentUserState.update((user) => (user ? { ...user, ...patch } : user));
  }

  clearSession(): void {
    this.accessTokenState.set(null);
    this.currentUserState.set(null);
    this.legal.clearPendingConsent();
    this.legal.clearStatus();
  }

  private applySession(response: AuthSessionResponse): void {
    this.accessTokenState.set(response.data.accessToken);
    this.currentUserState.set(response.data.user);
    this.legal.clearPendingConsent();
  }
}
