import { Component, OnDestroy, OnInit, NgZone, PLATFORM_ID, inject, signal, computed } from '@angular/core';
import { CommonModule, DOCUMENT, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { AuthResult } from '../services/auth.service';
import { SeoService } from '../services/seo.service';
import { Observable } from 'rxjs';
import { AppHeaderComponent } from '../components/app-header.component';
import { LucideCircleAlert, LucideEye, LucideEyeOff, LucideLockKeyhole, LucideMail, LucideShieldCheck, LucideUserRound, LucideX, LucideCheck } from '@lucide/angular';

declare const google: any;

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AppHeaderComponent, LucideCircleAlert, LucideEye, LucideEyeOff, LucideLockKeyhole, LucideMail, LucideShieldCheck, LucideUserRound, LucideX, LucideCheck],
  template: `
    <div class="auth-page font-body min-h-screen flex flex-col selection:bg-cv-accent/30 selection:text-white overflow-x-clip">
      <app-header [elevated]="true">
        <div header-right class="flex items-center">
          <button type="button" (click)="switchMode(mode() === 'signin' ? 'signup' : 'signin')" class="auth-header-link">
            {{ mode() === 'signin' ? 'Create account' : 'Sign in' }}
          </button>
        </div>
      </app-header>

      <main class="auth-main w-full flex-1 relative flex flex-col items-center justify-center px-4 sm:px-6 py-4 sm:py-6">
        <div class="auth-frame w-full max-w-[420px] mx-auto my-auto">
          <div class="auth-heading mb-5 text-center">
            <h1 class="font-body text-[27px] sm:text-[29px] font-semibold tracking-[-0.025em]">{{ mfaGate() ? (mfaGate()?.type === 'setup' ? 'Secure administrator account' : 'Verify it’s you') : mode() === 'signin' ? 'Sign in' : mode() === 'signup' ? 'Create your account' : mode() === 'reset' ? 'Choose a new password' : 'Verify your email' }}</h1>
            <p class="mt-2 text-sm leading-relaxed auth-muted">{{ mfaGate() ? (mfaGate()?.type === 'setup' ? 'Connect an authenticator app, then enter its current six-digit code.' : 'Enter the current code from your authenticator app.') : mode() === 'signin' ? 'Access your campaign workspace.' : mode() === 'signup' ? 'Set up your Converge account.' : mode() === 'reset' ? 'Use a new password to secure your account.' : 'Confirm your email address to activate your account.' }}</p>
          </div>

          <div class="w-full flex flex-col items-center">

            <div
              class="auth-form-card w-full max-w-[420px] transition-all duration-300"
              [class.animate-shake]="shakeForm()">
                <!-- Google SSO Button -->
                @if (mode() === 'signin' || mode() === 'signup') {
                <button
                  type="button"
                  (click)="handleGoogle()"
                  [disabled]="loading() || googleLoading()"
                  class="w-full h-10 px-4 rounded-[6px] bg-cv-control hover:bg-cv-control-hover active:scale-[0.99] text-cv-ink text-[13px] font-medium flex items-center justify-center gap-2.5 border border-cv-border hover:border-cv-border-bright focus-visible:outline-none focus-visible:border-cv-accent transition-all duration-150 cursor-pointer disabled:opacity-60">
                  @if (googleLoading()) {
                    <svg class="w-4 h-4 animate-spin text-cv-accent shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                      <path d="M12 3a9 9 0 1 0 9 9"/>
                    </svg>
                    <span>Connecting to Google...</span>
                  } @else {
                    <svg aria-hidden="true" class="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                      <path d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z" fill="#4285F4"></path>
                      <path d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.35 24 12 24z" fill="#34A853"></path>
                      <path d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.14-1.55.38-2.27V6.58H1.25C.45 8.17 0 9.99 0 12s.45 3.83 1.25 5.42l4.03-3.15z" fill="#FBBC05"></path>
                      <path d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.35 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z" fill="#EA4335"></path>
                    </svg>
                    <span>Continue with Google</span>
                  }
                </button>

                <!-- Hairline Divider -->
                <div class="relative my-3 flex items-center justify-center">
                  <div class="absolute inset-0 flex items-center"><div class="w-full bg-cv-border-soft h-[1px]"></div></div>
                  <span class="relative px-3 bg-cv-card text-xs text-cv-ink-muted">or with email</span>
                </div>
                }

                <!-- Alert Banner -->
                @if (banner(); as msg) {
                  <div
                    class="mb-2.5 px-3 py-2 rounded-[6px] border text-[13px] font-medium flex flex-col gap-2 animate-pop-in"
                    [ngClass]="msg.type === 'error'
                      ? 'bg-cv-danger-bg border-cv-danger-ink/30 text-cv-danger-ink'
                      : 'bg-cv-success-bg border-cv-green text-cv-success-ink'">
                    <div class="flex items-center justify-between gap-2">
                      <div class="flex items-center gap-2 min-w-0">
                        @if (msg.type === 'error') {
                          <svg lucideCircleAlert class="w-4 h-4 shrink-0" [size]="16" [strokeWidth]="1.8" aria-hidden="true"></svg>
                        } @else {
                          <svg lucideMail class="w-4 h-4 shrink-0" [size]="16" [strokeWidth]="1.8" aria-hidden="true"></svg>
                        }
                        <span class="leading-snug">{{ msg.text }}</span>
                      </div>
                      <button type="button" (click)="banner.set(null)" aria-label="Dismiss message" class="shrink-0 opacity-70 hover:opacity-100 p-0.5 cursor-pointer">
                        <svg lucideX [size]="14" [strokeWidth]="2" aria-hidden="true"></svg>
                      </button>
                    </div>

                  </div>
                }

                <!-- Sharp Editorial Form -->
                @if (mode() === 'verify') {
                  <div class="py-4 text-center text-sm text-cv-ink-muted" role="status">
                    @if (loading()) { Verifying your email… } @else { Follow the secure link in your email to activate your account. }
                  </div>
                } @else {
                <form (ngSubmit)="submit()" novalidate class="space-y-2.5">
                  @if (mode() === 'signup' && !mfaGate()) {
                    <div>
                      <div class="flex items-center justify-between mb-1">
                        <label for="auth-name" class="text-xs font-medium text-cv-ink">Full name</label>
                        @if (nameTouched() && nameError()) {
                          <span class="text-xs text-cv-red-soft font-medium">{{ nameError() }}</span>
                        }
                      </div>
                      <div
                        class="group flex items-center gap-2.5 h-10 px-3 rounded-[6px] bg-cv-well border transition-colors duration-150"
                        [ngClass]="nameTouched() && nameError()
                          ? 'border-cv-red'
                          : (nameValid() ? 'border-cv-green focus-within:border-cv-accent' : 'border-cv-border focus-within:border-cv-accent')">
                        <svg lucideUserRound class="shrink-0" [size]="16" [strokeWidth]="1.7" [ngClass]="nameTouched() && nameError() ? 'text-cv-red' : 'text-cv-ink-muted group-focus-within:text-cv-accent'" aria-hidden="true"></svg>
                        <input
                          id="auth-name"
                          [ngModel]="name()"
                          (ngModelChange)="onFieldChange(name, $event)"
                          (blur)="nameTouched.set(true)"
                          name="name"
                          autocomplete="name"
                          placeholder="Alex Morgan"
                          type="text"
                          class="flex-1 min-w-0 bg-transparent text-cv-ink placeholder:text-cv-ink-subtle text-[15px] outline-none"/>
                        @if (nameValid()) {
                          <svg lucideCheck class="text-cv-green shrink-0 animate-pop-in" [size]="16" [strokeWidth]="2" aria-hidden="true"></svg>
                        }
                      </div>
                    </div>
                  }

                  @if (mode() !== 'reset' && !mfaGate()) {
                  <div>
                    <div class="flex items-center justify-between mb-1">
                      <label for="auth-email" class="text-xs font-medium text-cv-ink">Email address</label>
                      @if (emailTouched() && emailError()) {
                        <span class="text-xs text-cv-red-soft font-medium">{{ emailError() }}</span>
                      }
                    </div>
                    <div
                      class="group flex items-center gap-2.5 h-10 px-3 rounded-[6px] bg-cv-well border transition-colors duration-150"
                      [ngClass]="emailTouched() && emailError()
                        ? 'border-cv-red'
                        : (emailValid() ? 'border-cv-green focus-within:border-cv-accent' : 'border-cv-border focus-within:border-cv-accent')">
                      <svg lucideMail class="shrink-0" [size]="16" [strokeWidth]="1.7" [ngClass]="emailTouched() && emailError() ? 'text-cv-red' : 'text-cv-ink-muted group-focus-within:text-cv-accent'" aria-hidden="true"></svg>
                      <input
                        id="auth-email"
                        [ngModel]="email()"
                        (ngModelChange)="onFieldChange(email, $event)"
                        (blur)="emailTouched.set(true)"
                        name="email"
                        autocomplete="email"
                        placeholder="name@company.com"
                        type="email"
                        class="flex-1 min-w-0 bg-transparent text-cv-ink placeholder:text-cv-ink-subtle text-[15px] outline-none"/>
                      @if (emailValid()) {
                        <svg lucideCheck class="text-cv-green shrink-0 animate-pop-in" [size]="16" [strokeWidth]="2" aria-hidden="true"></svg>
                      }
                    </div>
                  </div>
                  }

                  @if (!mfaGate()) {
                  <!-- Password Field -->
                  <div>
                    <div class="flex items-center justify-between mb-1">
                      <label for="auth-password" class="text-xs font-medium text-cv-ink">{{ mode() === 'signin' ? 'Password' : mode() === 'reset' ? 'New password' : 'Create password' }}</label>
                      @if (passwordTouched() && passwordError()) {
                        <span class="text-xs text-cv-red-soft font-medium">{{ passwordError() }}</span>
                      } @else if (mode() !== 'signin' && password().length > 0) {
                        <div class="flex items-center gap-1.5">
                          <div class="flex items-center gap-0.5">
                            <span class="w-3 h-1 rounded-xs transition-colors duration-200" [ngClass]="passwordStrength().score >= 1 ? passwordStrength().color : 'bg-cv-border-strong'"></span>
                            <span class="w-3 h-1 rounded-xs transition-colors duration-200" [ngClass]="passwordStrength().score >= 2 ? passwordStrength().color : 'bg-cv-border-strong'"></span>
                            <span class="w-3 h-1 rounded-xs transition-colors duration-200" [ngClass]="passwordStrength().score >= 3 ? passwordStrength().color : 'bg-cv-border-strong'"></span>
                            <span class="w-3 h-1 rounded-xs transition-colors duration-200" [ngClass]="passwordStrength().score >= 4 ? passwordStrength().color : 'bg-cv-border-strong'"></span>
                          </div>
                          <span class="text-[11px] font-semibold" [ngClass]="passwordStrength().textColor">{{ passwordStrength().label }}</span>
                        </div>
                      } @else if (mode() === 'signin') {
                        <button type="button" (click)="handleForgot()" class="text-xs font-medium text-cv-accent hover:text-cv-ink transition-colors cursor-pointer">Forgot password?</button>
                      }
                    </div>
                    <div
                      class="group flex items-center gap-2.5 h-10 px-3 rounded-[6px] bg-cv-well border transition-colors duration-150"
                      [ngClass]="passwordTouched() && passwordError()
                        ? 'border-cv-red'
                        : 'border-cv-border focus-within:border-cv-accent'">
                      <svg lucideLockKeyhole class="shrink-0" [size]="16" [strokeWidth]="1.7" [ngClass]="passwordTouched() && passwordError() ? 'text-cv-red' : 'text-cv-ink-muted group-focus-within:text-cv-accent'" aria-hidden="true"></svg>
                      <input
                        id="auth-password"
                        [ngModel]="password()"
                        (ngModelChange)="onFieldChange(password, $event)"
                        (blur)="passwordTouched.set(true)"
                        name="password"
                        [autocomplete]="mode() === 'signin' ? 'current-password' : 'new-password'"
                        [placeholder]="mode() === 'signin' ? 'Enter your password' : 'At least 8 characters'"
                        [type]="showPass() ? 'text' : 'password'"
                        class="flex-1 min-w-0 bg-transparent text-cv-ink placeholder:text-cv-ink-subtle text-[15px] outline-none"/>
                      <button
                        type="button"
                        (click)="showPass.set(!showPass())"
                        aria-label="Toggle password visibility"
                        class="shrink-0 w-7 h-7 rounded-[6px] hover:bg-cv-hover-pill flex items-center justify-center text-cv-ink-muted hover:text-cv-ink transition-colors cursor-pointer">
                        @if (showPass()) { <svg lucideEye [size]="16" [strokeWidth]="1.7" aria-hidden="true"></svg> }
                        @else { <svg lucideEyeOff [size]="16" [strokeWidth]="1.7" aria-hidden="true"></svg> }
                      </button>
                    </div>
                  </div>
                  }

                  @if (mfaGate(); as gate) {
                    @if (gate.type === 'setup') {
                      <div class="rounded-[6px] border border-cv-border bg-cv-well p-3 text-left">
                        <p class="text-xs font-medium text-cv-ink">Authenticator setup key</p>
                        <code class="mt-2 block break-all rounded bg-cv-card px-2.5 py-2 text-sm tracking-[0.08em] text-cv-ink">{{ gate.manualSecret }}</code>
                        <a [href]="gate.otpauthUri" class="mt-2 inline-flex text-xs font-medium text-cv-accent underline underline-offset-2">Open authenticator app</a>
                        <p class="mt-2 text-xs leading-relaxed text-cv-ink-muted">Save this key in a trusted authenticator app. Converge will ask for a new code each time an administrator signs in.</p>
                      </div>
                    }
                    <div>
                      <label for="auth-mfa-code" class="mb-1 block text-xs font-medium text-cv-ink">Six-digit authenticator code</label>
                      <input id="auth-mfa-code" [ngModel]="mfaCode()" (ngModelChange)="mfaCode.set($event)" name="mfaCode" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" placeholder="000000" class="h-10 w-full rounded-[6px] border border-cv-border bg-cv-well px-3 text-center font-mono text-lg tracking-[0.3em] text-cv-ink outline-none focus:border-cv-accent" />
                    </div>
                  }

                  <!-- Confirm Password -->
                  @if (mode() === 'signup' || mode() === 'reset') {
                    <div>
                      <div class="flex items-center justify-between mb-1">
                        <label for="auth-confirm" class="text-xs font-medium text-cv-ink">Confirm password</label>
                        @if (confirmTouched() && confirmError()) {
                          <span class="text-xs text-cv-red-soft font-medium">{{ confirmError() }}</span>
                        }
                      </div>
                      <div
                        class="group flex items-center gap-2.5 h-10 px-3 rounded-[6px] bg-cv-well border transition-colors duration-150"
                        [ngClass]="confirmTouched() && confirmError()
                          ? 'border-cv-red'
                          : (confirmValid() ? 'border-cv-green focus-within:border-cv-accent' : 'border-cv-border focus-within:border-cv-accent')">
                        <svg lucideShieldCheck class="shrink-0" [size]="16" [strokeWidth]="1.7" [ngClass]="confirmTouched() && confirmError() ? 'text-cv-red' : (confirmValid() ? 'text-cv-green' : 'text-cv-ink-muted group-focus-within:text-cv-accent')" aria-hidden="true"></svg>
                        <input
                          id="auth-confirm"
                          [ngModel]="confirmPassword()"
                          (ngModelChange)="onFieldChange(confirmPassword, $event)"
                          (blur)="confirmTouched.set(true)"
                          name="confirmPassword"
                          autocomplete="new-password"
                          placeholder="Re-enter password"
                          [type]="showConfirm() ? 'text' : 'password'"
                          class="flex-1 min-w-0 bg-transparent text-cv-ink placeholder:text-cv-ink-subtle text-[15px] outline-none"/>
                        <button
                          type="button"
                          (click)="showConfirm.set(!showConfirm())"
                          aria-label="Toggle confirm password visibility"
                          class="shrink-0 w-7 h-7 rounded-[6px] hover:bg-cv-hover-pill flex items-center justify-center text-cv-ink-muted hover:text-cv-ink transition-colors cursor-pointer">
                          @if (showConfirm()) { <svg lucideEye [size]="16" [strokeWidth]="1.7" aria-hidden="true"></svg> }
                          @else { <svg lucideEyeOff [size]="16" [strokeWidth]="1.7" aria-hidden="true"></svg> }
                        </button>
                      </div>
                    </div>
                  }

                  <!-- Editorial Submit Button -->
                  <button
                    type="submit"
                    [disabled]="loading()"
                    class="w-full h-10 mt-2 rounded-[6px] bg-cv-accent hover:bg-cv-accent-hover active:scale-[0.99] text-cv-on-accent text-[13px] font-semibold flex items-center justify-center gap-2 transition-colors duration-150 group cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cv-accent focus-visible:ring-offset-2">
                    @if (loading()) {
                      <svg class="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
                        <path d="M12 3a9 9 0 1 0 9 9"/>
                      </svg>
                      <span>{{ mode() === 'signin' ? 'Signing in…' : mode() === 'reset' ? 'Updating password…' : 'Creating account…' }}</span>
                    } @else {
                      <span>{{ mfaGate() ? (mfaGate()?.type === 'setup' ? 'Verify and enable MFA' : 'Verify code') : mode() === 'signin' ? 'Sign in' : mode() === 'reset' ? 'Save new password' : 'Create account' }}</span>
                    }
                  </button>
                </form>
                }

              <!-- Legal Line inside Card Footer -->
              @if (mode() !== 'verify') {
              <p class="mt-3 text-center text-xs text-cv-ink-muted leading-relaxed">
                By continuing, you agree to our
                <a routerLink="/terms" class="underline text-cv-ink hover:text-cv-accent transition-colors">Terms</a> &amp;
                <a routerLink="/privacy" class="underline text-cv-ink hover:text-cv-accent transition-colors">Privacy Policy</a>.
              </p>
              }
            </div>
          </div>
        </div>
      </main>

    </div>
  `
})
export class AuthComponent implements OnInit, OnDestroy {
  private readonly seo = inject(SeoService);
  private readonly doc = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private gsiLoadPromise: Promise<boolean> | null = null;
  mode = signal<'signin' | 'signup' | 'reset' | 'verify'>('signin');
  showPass = signal(false);
  showConfirm = signal(false);
  loading = signal(false);
  googleLoading = signal(false);
  shakeForm = signal(false);
  banner = signal<{ type: 'error' | 'success'; text: string } | null>(null);
  mfaGate = signal<null | { type: 'setup'; token: string; manualSecret: string; otpauthUri: string } | { type: 'challenge'; token: string }>(null);
  mfaCode = signal('');

  private googleClientId = '';
  private tokenClient: any = null;
  private googleTimer: any = null;
  private inviteToken = '';
  private actionToken = '';
  private returnUrl = '';
  name = signal('');
  email = signal('');
  password = signal('');
  confirmPassword = signal('');

  nameTouched = signal(false);
  emailTouched = signal(false);
  passwordTouched = signal(false);
  confirmTouched = signal(false);

  nameError = computed(() => {
    const v = this.name().trim();
    if (!v) return 'Required';
    if (v.length < 2) return 'Min 2 chars';
    return '';
  });
  nameValid = computed(() => this.name().trim().length >= 2);

  emailError = computed(() => {
    const v = this.email().trim();
    if (!v) return 'Required';
    if (!EMAIL_REGEX.test(v)) return 'Invalid email';
    return '';
  });
  emailValid = computed(() => EMAIL_REGEX.test(this.email().trim()));

  passwordError = computed(() => {
    const v = this.password();
    if (!v) return 'Required';
    const min = this.mode() === 'signin' ? 1 : 8;
    if (v.length < min) return `Min ${min} chars`;
    return '';
  });

  confirmError = computed(() => {
    if (this.mode() !== 'signup' && this.mode() !== 'reset') return '';
    if (!this.confirmPassword()) return 'Required';
    if (this.confirmPassword() !== this.password()) return 'Mismatch';
    return '';
  });
  confirmValid = computed(() =>
    (this.mode() === 'signup' || this.mode() === 'reset') && this.confirmPassword().length >= 8 && this.confirmPassword() === this.password()
  );

  passwordStrength = computed(() => {
    const p = this.password();
    let score = 0;
    if (p.length >= 6) score++;
    if (p.length >= 8) score++;
    if (/[A-Z]/.test(p) && /[a-z]/.test(p)) score++;
    if (/[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(p)) score++;

    if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-cv-red', textColor: 'text-cv-red' };
    if (score === 2) return { score: 2, label: 'Fair', color: 'bg-cv-gold', textColor: 'text-cv-gold' };
    if (score === 3) return { score: 3, label: 'Good', color: 'bg-cv-accent', textColor: 'text-cv-accent' };
    return { score: 4, label: 'Strong', color: 'bg-cv-green', textColor: 'text-cv-green' };
  });

  constructor(
    private authService: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    private ngZone: NgZone
  ) {}

  ngOnInit(): void {
    this.seo.update({
      title: 'Sign In or Create a Free Account | Converge',
      description: 'Sign in to your Converge account or create one to manage creator campaigns, live performance, and shared deliverables.',
      path: '/auth'
    });
    this.seo.setJsonLd('breadcrumb', {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: this.seo.buildCanonicalUrl('/')
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Sign In',
          item: this.seo.buildCanonicalUrl('/auth')
        }
      ]
    });

    if (isPlatformBrowser(this.platformId) && this.authService.isAuthenticated()) {
      this.router.navigateByUrl(this.authService.dashboardRoute(), { replaceUrl: true });
      return;
    }

    this.route.queryParams.subscribe(p => {
      const candidateReturnUrl = typeof p['returnUrl'] === 'string' ? p['returnUrl'].trim() : '';
      this.returnUrl = candidateReturnUrl.startsWith('/workspace') && !candidateReturnUrl.startsWith('//')
        ? candidateReturnUrl
        : '';
      const m = String(p['mode'] || '').trim().toLowerCase();
      if (m === 'signup' || m === 'register' || m === 'onboard') {
        this.switchMode('signup');
      } else if (m === 'signin' || m === 'login') {
        this.switchMode('signin');
      } else if (m === 'reset') {
        this.mode.set('reset');
      } else if (m === 'verify') {
        this.mode.set('verify');
      }
      if (p['email']) {
        this.email.set(String(p['email']).trim());
      }
      this.actionToken = String(p['token'] || '').trim();
      this.inviteToken = String(p['activationToken'] || (m === 'signup' ? p['token'] : '') || '').trim();
      if (p['reason'] === 'expired') {
        this.showError('Your session expired or was signed out. Please sign in again.');
      }
      if (m === 'verify') {
        if (!this.actionToken) {
          this.showError('This email verification link is incomplete. Request a new verification email.');
        } else {
          this.loading.set(true);
          this.authService.verifyEmail(this.actionToken).subscribe({
            next: () => {
              this.loading.set(false);
              this.router.navigateByUrl(this.postAuthRoute(), { replaceUrl: true });
            },
            error: err => {
              this.loading.set(false);
              this.showError(err?.error?.error || 'This verification link has expired or was already used.');
            }
          });
        }
      } else if (m === 'reset' && !this.actionToken) {
        this.showError('This password reset link is incomplete. Request a new one.');
      }
    });

    if (isPlatformBrowser(this.platformId) && this.mode() !== 'verify') {
      this.ensureGoogleGsiScript().then((loaded) => {
        if (loaded) this.initGoogleTokenClient();
      });

      this.authService.getConfig().subscribe({
        next: (cfg) => {
          this.googleClientId = cfg.googleClientId;
          this.initGoogleTokenClient();
        },
        error: () => {}
      });
    }
  }

  ngOnDestroy(): void {
    this.clearGoogleTimer();
    this.seo.clearJsonLd('breadcrumb');
  }

  private ensureGoogleGsiScript(): Promise<boolean> {
    if (!isPlatformBrowser(this.platformId)) {
      return Promise.resolve(false);
    }
    if (typeof google !== 'undefined' && google?.accounts?.oauth2) {
      return Promise.resolve(true);
    }
    if (this.gsiLoadPromise) {
      return this.gsiLoadPromise;
    }
    this.gsiLoadPromise = new Promise<boolean>((resolve) => {
      const existing = this.doc.querySelector<HTMLScriptElement>('script[src*="accounts.google.com/gsi/client"]');
      if (existing) {
        if (typeof google !== 'undefined' && google?.accounts?.oauth2) {
          resolve(true);
          return;
        }
        existing.addEventListener('load', () => resolve(true), { once: true });
        existing.addEventListener('error', () => resolve(false), { once: true });
        return;
      }
      const script = this.doc.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      this.doc.head.appendChild(script);
    });
    return this.gsiLoadPromise;
  }

  private initGoogleTokenClient(): boolean {
    if (!this.googleClientId || typeof google === 'undefined' || !google?.accounts?.oauth2) {
      return false;
    }
    if (!this.tokenClient) {
      this.tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: this.googleClientId,
        scope: 'openid email profile',
        callback: (resp: any) => {
          this.ngZone.run(() => {
            this.clearGoogleTimer();
            if (resp?.access_token) {
              this.submitGoogleAccessToken(resp.access_token);
            } else {
              this.googleLoading.set(false);
              this.showError(resp?.error_description || 'Google Sign-In did not complete. Please try again.');
            }
          });
        },
        error_callback: (err: any) => {
          this.ngZone.run(() => {
            this.clearGoogleTimer();
            this.googleLoading.set(false);
            if (err?.type === 'popup_closed') {
              return;
            }
            this.showError('Google Sign-In window could not open. Please allow popups or sign in with email below.');
          });
        }
      });
    }
    return true;
  }

  private clearGoogleTimer() {
    if (this.googleTimer) {
      clearTimeout(this.googleTimer);
      this.googleTimer = null;
    }
  }

  onFieldChange(targetSignal: { set: (val: string) => void }, value: string) {
    targetSignal.set(value);
    if (this.banner()) {
      this.banner.set(null);
    }
  }

  switchMode(newMode: 'signin' | 'signup') {
    this.mode.set(newMode);
    this.mfaGate.set(null);
    this.mfaCode.set('');
    this.banner.set(null);
    this.nameTouched.set(false);
    this.emailTouched.set(false);
    this.passwordTouched.set(false);
    this.confirmTouched.set(false);
  }

  private showError(text: string) {
    this.banner.set({ type: 'error', text });
  }

  private showSuccess(text: string) {
    this.banner.set({ type: 'success', text });
  }

  private triggerShake() {
    this.shakeForm.set(false);
    setTimeout(() => this.shakeForm.set(true), 10);
    setTimeout(() => this.shakeForm.set(false), 400);
  }

  submit() {
    this.banner.set(null);
    const mfaGate = this.mfaGate();
    if (mfaGate) {
      const code = this.mfaCode().trim();
      if (!/^\d{6}$/.test(code)) {
        this.showError('Enter the six-digit code from your authenticator app.');
        return;
      }
      this.loading.set(true);
      const result = mfaGate.type === 'setup'
        ? this.authService.completeAdminMfaSetup(mfaGate.token, code)
        : this.authService.completeAdminMfaLogin(mfaGate.token, code);
      result.subscribe({
        next: () => {
          this.loading.set(false);
          this.router.navigateByUrl(this.postAuthRoute(), { replaceUrl: true });
        },
        error: err => {
          this.loading.set(false);
          this.showError(err?.error?.error || 'The authenticator code could not be verified.');
        }
      });
      return;
    }
    this.emailTouched.set(true);
    this.passwordTouched.set(true);

    if (this.mode() === 'signup') {
      this.nameTouched.set(true);
      this.confirmTouched.set(true);
      if (this.nameError() || this.emailError() || this.passwordError() || this.confirmError()) {
        this.triggerShake();
        return;
      }
    } else if (this.mode() === 'reset') {
      this.confirmTouched.set(true);
      if (this.passwordError() || this.confirmError()) {
        this.triggerShake();
        return;
      }
    } else if (this.emailError() || this.passwordError()) {
      this.triggerShake();
      return;
    }

    this.loading.set(true);
    if (this.mode() === 'reset') {
      this.authService.resetPassword(this.actionToken, this.password()).subscribe({
        next: res => {
          this.loading.set(false);
          this.password.set('');
          this.confirmPassword.set('');
          this.mode.set('signin');
          this.showSuccess(res.message || 'Password updated. Sign in with your new password.');
        },
        error: err => {
          this.loading.set(false);
          this.showError(err?.error?.error || 'This password reset link has expired or was already used.');
        }
      });
      return;
    }

    const obs: Observable<AuthResult> = this.mode() === 'signup'
      ? this.authService.signup(
          this.name().trim(),
          this.email().trim(),
          this.password(),
          this.inviteToken
        )
      : this.authService.login(this.email().trim(), this.password());

    obs.subscribe({
      next: (res) => {
        this.loading.set(false);
        if ('verificationRequired' in res && res.verificationRequired) {
          this.mode.set('signin');
          this.password.set('');
          this.showSuccess(res.message);
          return;
        }
        if ('mfaSetupRequired' in res) {
          this.mfaCode.set('');
          this.mfaGate.set({ type: 'setup', token: res.setupToken, manualSecret: res.manualSecret, otpauthUri: res.otpauthUri });
          this.showSuccess(res.message);
          return;
        }
        if ('mfaRequired' in res) {
          this.mfaCode.set('');
          this.mfaGate.set({ type: 'challenge', token: res.challengeToken });
          this.showSuccess(res.message);
          return;
        }
        this.router.navigateByUrl(this.postAuthRoute(), { replaceUrl: true });
      },
      error: (err) => {
        this.loading.set(false);
        this.triggerShake();
        this.showError(err?.error?.error || 'Sign-in failed. Please check your email and password.');
      }
    });
  }

  async handleGoogle() {
    this.banner.set(null);
    this.googleLoading.set(true);
    const scriptReady = await this.ensureGoogleGsiScript();
    if (!scriptReady) {
      this.googleLoading.set(false);
      this.showError('Google Sign-In could not load (possibly blocked by a browser extension). Please sign in with email below.');
      return;
    }

    if (!this.googleClientId) {
      this.authService.getConfig().subscribe({
        next: (cfg) => {
          this.googleClientId = (cfg?.googleClientId || '').trim();
          this.googleLoading.set(false);
          if (!this.googleClientId) {
            this.showError('Google Sign-In is not available right now. Please sign in or create an account with Email below.');
            return;
          }
          this.launchGooglePopup();
        },
        error: () => {
          this.googleLoading.set(false);
          this.showError('Still connecting — please wait a few seconds and try again.');
        }
      });
      return;
    }
    this.googleLoading.set(false);
    this.launchGooglePopup();
  }

  private launchGooglePopup() {
    if (!this.initGoogleTokenClient()) {
      this.showError('Google Sign-In is still loading or blocked by your browser. Please try again or use email.');
      return;
    }
    this.clearGoogleTimer();
    this.googleLoading.set(true);
    try {
      this.tokenClient.requestAccessToken({ prompt: 'select_account' });
      this.googleTimer = setTimeout(() => {
        this.ngZone.run(() => {
          if (this.googleLoading() && document.hasFocus()) {
            this.googleLoading.set(false);
            this.showError('Google Sign-In popup could not open here. Please allow popups or sign in with email.');
          }
        });
      }, 2500);
    } catch {
      this.googleLoading.set(false);
      this.showError('Google Sign-In could not be started here. Please sign in with email.');
    }
  }

  private submitGoogleAccessToken(accessToken: string) {
    this.authService.googleLogin({
      accessToken,
      mode: this.mode() === 'signup' ? 'signup' : 'signin'
    }).subscribe({
      next: (res) => {
        this.googleLoading.set(false);
        if ('mfaSetupRequired' in res) {
          this.mfaGate.set({ type: 'setup', token: res.setupToken, manualSecret: res.manualSecret, otpauthUri: res.otpauthUri });
          this.showSuccess(res.message);
          return;
        }
        if ('mfaRequired' in res) {
          this.mfaGate.set({ type: 'challenge', token: res.challengeToken });
          this.showSuccess(res.message);
          return;
        }
        this.router.navigateByUrl(this.postAuthRoute(), { replaceUrl: true });
      },
      error: (err) => {
        this.googleLoading.set(false);
        this.triggerShake();
        this.showError(err?.error?.error || 'Google sign-in failed.');
      }
    });
  }

  private postAuthRoute(): string {
    return this.returnUrl || this.authService.dashboardRoute();
  }

  handleForgot() {
    this.banner.set(null);
    this.emailTouched.set(true);
    if (this.emailError()) {
      this.triggerShake();
      this.showError('Enter your email address first to receive reset instructions.');
      return;
    }
    this.authService.forgotPassword(this.email().trim()).subscribe({
      next: (res) => this.showSuccess(res.message),
      error: () => this.showSuccess('Password reset instructions sent if the account exists.')
    });
  }
}
