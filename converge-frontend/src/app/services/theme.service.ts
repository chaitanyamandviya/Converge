import { Injectable, computed, effect, signal } from '@angular/core';

export type AppTheme = 'dark' | 'light';
export type ThemePreference = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'converge-theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly preference = signal<ThemePreference>(this.readInitialPreference());
  private readonly systemDark = signal<boolean>(this.readSystemDark());

  readonly theme = computed<AppTheme>(() => {
    const pref = this.preference();
    if (pref === 'system') {
      return this.systemDark() ? 'dark' : 'light';
    }
    return pref;
  });

  constructor() {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const mql = window.matchMedia('(prefers-color-scheme: dark)');
      const onChange = (e: MediaQueryListEvent) => this.systemDark.set(e.matches);
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', onChange);
      }
    }

    effect(() => {
      const resolved = this.theme();
      const pref = this.preference();
      this.applyToDocument(resolved);
      this.persistPreference(pref);
    });
  }

  toggle(): void {
    this.preference.set(this.theme() === 'dark' ? 'light' : 'dark');
  }

  setTheme(next: ThemePreference): void {
    this.preference.set(next);
  }

  private readSystemDark(): boolean {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  private readInitialPreference(): ThemePreference {
    try {
      const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        return saved;
      }
    } catch {
      // Ignore storage access errors in restricted frames
    }
    return 'light';
  }

  private persistPreference(pref: ThemePreference): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, pref);
      }
    } catch {
      // Ignore storage access errors
    }
  }

  private applyToDocument(theme: AppTheme): void {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.add('light');
      root.classList.remove('dark');
    } else {
      root.classList.add('dark');
      root.classList.remove('light');
    }
  }
}
