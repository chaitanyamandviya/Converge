import { Injectable, NgZone, OnDestroy, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, finalize, from, map, of, shareReplay, switchMap, tap, throwError } from 'rxjs';

export type AccountPersona = 'BRAND' | 'AGENCY';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: 'SYSTEM_ADMIN' | 'BRAND_MANAGER' | 'AGENCY_MANAGER' | 'CREATOR' | 'PENDING_ONBOARDING';
  accountType?: 'ADMIN' | 'BRAND' | 'AGENCY' | 'UNASSIGNED';
  verified: boolean;
}

export interface AuthResponse {
  token: string;
  refreshToken?: string;
  user: AuthUser;
}

export interface VerificationRequired {
  verificationRequired: true;
  message: string;
}

export type AdminMfaGate =
  | { mfaSetupRequired: true; setupToken: string; manualSecret: string; otpauthUri: string; message: string }
  | { mfaRequired: true; challengeToken: string; message: string };

export type AuthResult = AuthResponse | VerificationRequired | AdminMfaGate;

interface ActiveTabRecord {
  email: string;
  lastSeenMs: number;
}

const SESSION_TOKEN_KEY = 'converge_token';
const SESSION_REFRESH_TOKEN_KEY = 'converge_refresh_token';
const SESSION_USER_KEY = 'converge_user';
const SESSION_TAB_ID_KEY = 'converge_tab_id';
const LOGIN_SYNC_PENDING_KEY = 'converge_login_sync_pending';
const TAB_SYNCED_BRANDS_PREFIX = 'converge_login_synced_brand_';
const ACTIVE_TABS_REGISTRY_KEY = 'converge_active_tabs';
const SESSION_CHANNEL_NAME = 'converge_auth_sessions';
const HEARTBEAT_INTERVAL_MS = 4000;
const HEARTBEAT_STALE_MS = 12000;
const ALLOWED_ROLES = new Set<AuthUser['role']>(['SYSTEM_ADMIN', 'BRAND_MANAGER', 'AGENCY_MANAGER', 'CREATOR', 'PENDING_ONBOARDING']);

@Injectable({ providedIn: 'root' })
export class AuthService implements OnDestroy {
  private readonly ngZone = inject(NgZone);
  private readonly apiBase = '/api/auth';
  private refreshInFlight: Observable<AuthResponse> | null = null;
  private readonly runtimeId = this.createUniqueId();
  private readonly tabId = this.loadOrCreateTabId();
  private channel: BroadcastChannel | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private serverVerifiedThisLoad = false;

  readonly currentUser = signal<AuthUser | null>(null);

  constructor(private http: HttpClient) {
    // Purge legacy cross-tab shared credentials so each tab keeps its own sessionStorage session.
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(SESSION_TOKEN_KEY);
      localStorage.removeItem(SESSION_USER_KEY);
    }

    const restored = this.loadStoredUser();
    this.currentUser.set(restored);

    if (typeof window !== 'undefined') {
      this.initCrossTabPresence();
      if (restored) {
        this.registerTabPresence(restored.email);
      }
    }
  }

  ngOnDestroy(): void {
    this.stopHeartbeat();
    this.unregisterTabPresence();
    this.channel?.close();
  }

  private createUniqueId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `tab-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  private loadOrCreateTabId(): string {
    if (typeof sessionStorage === 'undefined') {
      return this.runtimeId;
    }
    try {
      const existing = sessionStorage.getItem(SESSION_TAB_ID_KEY);
      if (existing) return existing;
      sessionStorage.setItem(SESSION_TAB_ID_KEY, this.runtimeId);
      return this.runtimeId;
    } catch {
      return this.runtimeId;
    }
  }

  private parseJwtPayload(token: string | null): { sub: string; role: AuthUser['role']; exp: number } | null {
    if (!token) return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    try {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
      const payload = JSON.parse(atob(padded));
      const sub = typeof payload?.sub === 'string' ? payload.sub.trim().toLowerCase() : '';
      const role = payload?.role;
      const exp = typeof payload?.exp === 'number' ? payload.exp : 0;
      if (!sub || !ALLOWED_ROLES.has(role) || !exp || exp * 1000 <= Date.now()) {
        return null;
      }
      return { sub, role, exp };
    } catch {
      return null;
    }
  }

  private loadStoredUser(): AuthUser | null {
    if (typeof sessionStorage === 'undefined') return null;
    try {
      const token = sessionStorage.getItem(SESSION_TOKEN_KEY);
      const rawUser = sessionStorage.getItem(SESSION_USER_KEY);
      if (!token || !rawUser) return null;
      const claims = this.parseJwtPayload(token);
      if (!claims) {
        this.clearTabStorage();
        return null;
      }
      const parsed = JSON.parse(rawUser) as AuthUser;
      if (!parsed?.email || parsed.email.trim().toLowerCase() !== claims.sub) {
        this.clearTabStorage();
        return null;
      }
      // Always treat the signed JWT role claim as authoritative client-side.
      return {
        ...parsed,
        email: claims.sub,
        role: claims.role
      };
    } catch {
      this.clearTabStorage();
      return null;
    }
  }

  get token(): string | null {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(SESSION_TOKEN_KEY);
    if (!raw || !this.parseJwtPayload(raw)) {
      return null;
    }
    return raw;
  }

  isAuthenticated(): boolean {
    const t = this.token;
    const u = this.currentUser();
    if (!t || !u) {
      if (this.currentUser() !== null) {
        this.clearTabStorage();
        this.currentUser.set(null);
      }
      return false;
    }
    return true;
  }

  dashboardRoute(): string {
    const role = this.currentUser()?.role;
    if (role === 'SYSTEM_ADMIN') return '/admin';
    if (role === 'PENDING_ONBOARDING') return '/onboarding';
    return '/workspace';
  }

  verifySessionWithServer(): void {
    if (!this.isAuthenticated() || this.serverVerifiedThisLoad) {
      return;
    }
    this.serverVerifiedThisLoad = true;
    this.http.get<AuthUser>(`${this.apiBase}/me`).pipe(
      tap(user => {
        if (user?.email && this.currentUser()?.email.toLowerCase() === user.email.toLowerCase()) {
          sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(user));
          this.currentUser.set(user);
        }
      }),
      catchError(() => of(null))
    ).subscribe();
  }

  private initCrossTabPresence(): void {
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(SESSION_CHANNEL_NAME);
      this.channel.onmessage = (ev: MessageEvent) => {
        const msg = ev.data;
        if (!msg || msg.requesterRuntimeId === this.runtimeId) return;
        if (msg.type === 'PING_USER' && typeof msg.email === 'string') {
          const activeUser = this.currentUser();
          if (activeUser && this.isAuthenticated() && activeUser.email.toLowerCase() === msg.email.toLowerCase()) {
            this.channel?.postMessage({
              type: 'USER_ALIVE',
              email: activeUser.email.toLowerCase(),
              ownerRuntimeId: this.runtimeId,
              ownerTabId: this.tabId
            });
          }
        }
        if (msg.type === 'OPEN_SHARED_REELS' && msg.targetTabId === this.tabId
            && this.isAuthenticated() && this.isBrandUser() && typeof msg.requestId === 'string') {
          this.ngZone.run(() => {
            window.dispatchEvent(new CustomEvent('converge-open-shared-reels', {
              detail: { requestId: msg.requestId }
            }));
          });
        }
      };
    }

    const cleanup = () => this.unregisterTabPresence();
    window.addEventListener('pagehide', cleanup);
    window.addEventListener('beforeunload', cleanup);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && this.isAuthenticated()) {
        const email = this.currentUser()?.email;
        if (email) this.writeRegistryEntry(email);
      }
    });
  }

  private registerTabPresence(email: string): void {
    this.writeRegistryEntry(email);
    this.stopHeartbeat();
    this.ngZone.runOutsideAngular(() => {
      this.heartbeatTimer = setInterval(() => {
        const u = this.currentUser();
        if (this.isAuthenticated() && u?.email) {
          this.writeRegistryEntry(u.email);
        } else {
          this.unregisterTabPresence();
        }
      }, HEARTBEAT_INTERVAL_MS);
    });
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private readActiveTabsMap(maxAgeMs = HEARTBEAT_STALE_MS): Record<string, ActiveTabRecord> {
    if (typeof localStorage === 'undefined') return {};
    try {
      const raw = localStorage.getItem(ACTIVE_TABS_REGISTRY_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return {};
      const now = Date.now();
      const cleaned: Record<string, ActiveTabRecord> = {};
      for (const [k, v] of Object.entries(parsed)) {
        const rec = v as ActiveTabRecord;
        if (rec && typeof rec.email === 'string' && typeof rec.lastSeenMs === 'number'
            && now - rec.lastSeenMs <= maxAgeMs) {
          cleaned[k] = rec;
        }
      }
      return cleaned;
    } catch {
      return {};
    }
  }

  /** Ask an existing signed-in workspace tab to open the inbox without sharing credentials. */
  async requestShareInboxHandoff(): Promise<'opened' | 'available' | 'none'> {
    const candidates = Object.entries(this.readActiveTabsMap(5 * 60 * 1000))
      .filter(([id]) => id !== this.tabId)
      .sort((a, b) => b[1].lastSeenMs - a[1].lastSeenMs)
      .slice(0, 3);
    if (!candidates.length) return 'none';
    if (!this.channel) return 'available';

    for (const [targetTabId] of candidates) {
      const requestId = this.createUniqueId();
      const acknowledged = await new Promise<boolean>(resolve => {
        let settled = false;
        const finish = (value: boolean) => {
          if (settled) return;
          settled = true;
          this.channel?.removeEventListener('message', onMessage);
          resolve(value);
        };
        const onMessage = (event: MessageEvent) => {
          const msg = event.data;
          if (msg?.type === 'SHARE_INBOX_OPENED' && msg?.requestId === requestId && msg?.targetTabId === targetTabId) {
            finish(true);
          }
        };
        this.channel?.addEventListener('message', onMessage);
        this.channel?.postMessage({ type: 'OPEN_SHARED_REELS', requestId, targetTabId, requesterRuntimeId: this.runtimeId });
        setTimeout(() => finish(false), 650);
      });
      if (acknowledged) return 'opened';
    }
    return 'available';
  }

  acknowledgeShareInboxHandoff(requestId: string): void {
    if (requestId && this.channel) {
      this.channel.postMessage({ type: 'SHARE_INBOX_OPENED', requestId, targetTabId: this.tabId });
    }
  }

  private writeRegistryEntry(email: string): void {
    if (typeof localStorage === 'undefined') return;
    try {
      const map = this.readActiveTabsMap();
      map[this.tabId] = { email: email.trim().toLowerCase(), lastSeenMs: Date.now() };
      localStorage.setItem(ACTIVE_TABS_REGISTRY_KEY, JSON.stringify(map));
    } catch {}
  }

  private unregisterTabPresence(): void {
    this.stopHeartbeat();
    if (typeof localStorage === 'undefined') return;
    try {
      const map = this.readActiveTabsMap();
      if (map[this.tabId]) {
        delete map[this.tabId];
        localStorage.setItem(ACTIVE_TABS_REGISTRY_KEY, JSON.stringify(map));
      }
    } catch {}
  }

  private async isEmailActiveElsewhere(rawEmail: string): Promise<'SAME_TAB' | 'OTHER_TAB' | null> {
    const email = rawEmail.trim().toLowerCase();
    if (!email) return null;

    if (this.isAuthenticated()) {
      return 'SAME_TAB';
    }

    if (this.channel) {
      const repliedAlive = await new Promise<boolean>((resolve) => {
        let settled = false;
        const onMsg = (ev: MessageEvent) => {
          const msg = ev.data;
          if (msg?.type === 'USER_ALIVE' && msg?.email === email && msg?.ownerRuntimeId !== this.runtimeId) {
            settled = true;
            this.channel?.removeEventListener('message', onMsg);
            resolve(true);
          }
        };
        this.channel!.addEventListener('message', onMsg);
        this.channel!.postMessage({
          type: 'PING_USER',
          email,
          requesterRuntimeId: this.runtimeId
        });
        setTimeout(() => {
          if (!settled) {
            this.channel?.removeEventListener('message', onMsg);
            resolve(false);
          }
        }, 120);
      });
      if (repliedAlive) {
        return 'OTHER_TAB';
      }
    }

    const tabs = this.readActiveTabsMap();
    for (const [id, rec] of Object.entries(tabs)) {
      if (id !== this.tabId && rec.email.toLowerCase() === email) {
        return 'OTHER_TAB';
      }
    }
    return null;
  }

  private ensureSessionSlotAvailable(email: string): Observable<void> {
    return from(this.isEmailActiveElsewhere(email)).pipe(
      switchMap(conflict => {
        if (conflict === 'SAME_TAB') {
          return throwError(() => ({
            error: { error: `You are already signed in as ${this.currentUser()?.email} in this tab. Sign out first to switch accounts.` }
          }));
        }
        if (conflict === 'OTHER_TAB') {
          return throwError(() => ({
            error: { error: `Account ${email.trim().toLowerCase()} is already signed in on another tab. Sign out there or sign in with a different user.` }
          }));
        }
        return of(undefined);
      })
    );
  }

  signup(
    name: string,
    email: string,
    password: string,
    token?: string,
    accountType?: AccountPersona,
    workspaceName?: string
  ): Observable<AuthResponse | VerificationRequired> {
    const payload: Record<string, string> = { name, email, password };
    if (token && token.trim()) {
      payload['token'] = token.trim();
    }
    if (accountType) {
      payload['accountType'] = accountType;
    }
    if (workspaceName && workspaceName.trim()) {
      payload['workspaceName'] = workspaceName.trim();
    }
    return this.ensureSessionSlotAvailable(email).pipe(
      switchMap(() => this.http.post<AuthResponse | VerificationRequired>(`${this.apiBase}/signup`, payload)),
      switchMap(res => 'verificationRequired' in res ? of(res) : this.acceptAuthResponse(res))
    );
  }

  login(email: string, password: string, accountType?: AccountPersona): Observable<AuthResponse | AdminMfaGate> {
    const payload: Record<string, string> = { email, password };
    if (accountType) {
      payload['accountType'] = accountType;
    }
    return this.ensureSessionSlotAvailable(email).pipe(
      switchMap(() => this.http.post<AuthResponse | AdminMfaGate>(`${this.apiBase}/login`, payload)),
      switchMap(res => this.isAdminMfaGate(res) ? of(res) : this.acceptAuthResponse(res))
    );
  }

  getConfig(): Observable<{ googleClientId: string }> {
    return this.http.get<{ googleClientId: string }>(`${this.apiBase}/config`);
  }

  googleLogin(payload: {
    idToken?: string;
    accessToken?: string;
    accountType?: AccountPersona;
    workspaceName?: string;
    mode?: 'signin' | 'signup';
  }): Observable<AuthResponse | AdminMfaGate> {
    if (this.isAuthenticated()) {
      return throwError(() => ({
        error: { error: `You are already signed in as ${this.currentUser()?.email} in this tab. Sign out first to switch accounts.` }
      }));
    }
    return this.http.post<AuthResponse | AdminMfaGate>(`${this.apiBase}/google`, payload).pipe(
      switchMap(res => this.isAdminMfaGate(res) ? of(res) : this.acceptAuthResponse(res))
    );
  }

  completeAdminMfaSetup(setupToken: string, code: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiBase}/mfa/setup/confirm`, { setupToken, code }).pipe(
      switchMap(res => this.acceptAuthResponse(res))
    );
  }

  completeAdminMfaLogin(challengeToken: string, code: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiBase}/mfa/login/verify`, { challengeToken, code }).pipe(
      switchMap(res => this.acceptAuthResponse(res))
    );
  }

  private isAdminMfaGate(res: AuthResponse | AdminMfaGate): res is AdminMfaGate {
    return 'mfaRequired' in res || 'mfaSetupRequired' in res;
  }

  completeOnboarding(accountType: AccountPersona, workspaceName: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiBase}/onboard`, { accountType, workspaceName }).pipe(
      tap(res => this.persistAuth(res))
    );
  }

  isAgencyUser(): boolean {
    const u = this.currentUser();
    return u?.role === 'AGENCY_MANAGER' || u?.accountType === 'AGENCY';
  }

  isBrandUser(): boolean {
    const u = this.currentUser();
    return u?.role === 'BRAND_MANAGER' || u?.accountType === 'BRAND';
  }

  private acceptAuthResponse(res: AuthResponse): Observable<AuthResponse> {
    return this.ensureSessionSlotAvailable(res.user.email).pipe(
      tap(() => this.persistAuth(res)),
      map(() => res)
    );
  }

  forgotPassword(email: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.apiBase}/forgot-password`, { email });
  }

  verifyEmail(token: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiBase}/verify-email`, { token }).pipe(
      switchMap(res => this.acceptAuthResponse(res))
    );
  }

  resetPassword(token: string, password: string): Observable<{ passwordReset: boolean; message: string }> {
    return this.http.post<{ passwordReset: boolean; message: string }>(`${this.apiBase}/reset-password`, { token, password });
  }

  hasRefreshToken(): boolean {
    return typeof sessionStorage !== 'undefined' && !!sessionStorage.getItem(SESSION_REFRESH_TOKEN_KEY);
  }

  refreshSession(): Observable<AuthResponse> {
    if (this.refreshInFlight) return this.refreshInFlight;
    const refreshToken = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(SESSION_REFRESH_TOKEN_KEY) : null;
    if (!refreshToken) return throwError(() => new Error('Refresh token unavailable'));
    this.refreshInFlight = this.http.post<AuthResponse>(`${this.apiBase}/refresh`, { refreshToken }).pipe(
      tap(res => this.persistAuth(res)),
      finalize(() => { this.refreshInFlight = null; }),
      shareReplay({ bufferSize: 1, refCount: false })
    );
    return this.refreshInFlight;
  }

  logout(): void {
    const token = this.token;
    if (token) {
      this.http.post(`${this.apiBase}/logout`, {}).pipe(finalize(() => this.clearLocalSession())).subscribe({ error: () => {} });
      return;
    }
    this.clearLocalSession();
  }

  shouldAutoSyncBrandOnVisit(brandId: string): boolean {
    if (!brandId || typeof sessionStorage === 'undefined') return false;
    try {
      const loginPending = sessionStorage.getItem(LOGIN_SYNC_PENDING_KEY) === '1';
      const brandKey = `${TAB_SYNCED_BRANDS_PREFIX}${brandId}`;
      const alreadySyncedInTab = sessionStorage.getItem(brandKey) === '1';
      if (loginPending || !alreadySyncedInTab) {
        sessionStorage.removeItem(LOGIN_SYNC_PENDING_KEY);
        sessionStorage.setItem(brandKey, '1');
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  private clearLoginSyncTracking(): void {
    if (typeof sessionStorage === 'undefined') return;
    try {
      sessionStorage.removeItem(LOGIN_SYNC_PENDING_KEY);
      const toRemove: string[] = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const k = sessionStorage.key(i);
        if (k && k.startsWith(TAB_SYNCED_BRANDS_PREFIX)) {
          toRemove.push(k);
        }
      }
      for (const k of toRemove) {
        sessionStorage.removeItem(k);
      }
    } catch {}
  }

  private clearTabStorage(): void {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(SESSION_TOKEN_KEY);
      sessionStorage.removeItem(SESSION_REFRESH_TOKEN_KEY);
      sessionStorage.removeItem(SESSION_USER_KEY);
      this.clearLoginSyncTracking();
    }
  }

  private persistAuth(res: AuthResponse): void {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(SESSION_TOKEN_KEY, res.token);
      if (res.refreshToken) sessionStorage.setItem(SESSION_REFRESH_TOKEN_KEY, res.refreshToken);
      sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(res.user));
      this.clearLoginSyncTracking();
      sessionStorage.setItem(LOGIN_SYNC_PENDING_KEY, '1');
    }
    this.serverVerifiedThisLoad = true;
    this.currentUser.set(res.user);
    this.registerTabPresence(res.user.email);
  }

  private clearLocalSession(): void {
    this.clearTabStorage();
    this.unregisterTabPresence();
    this.serverVerifiedThisLoad = false;
    this.currentUser.set(null);
  }
}
