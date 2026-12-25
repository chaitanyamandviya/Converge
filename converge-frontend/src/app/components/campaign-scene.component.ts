import { isPlatformBrowser } from '@angular/common';
import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, OnDestroy, PLATFORM_ID, ViewChild, effect, inject, signal } from '@angular/core';
import { LucidePause, LucidePlay } from '@lucide/angular';
import { ThemeService } from '../services/theme.service';
import type { CampaignScene } from './campaign-scene';

@Component({
  selector: 'app-campaign-scene',
  standalone: true,
  imports: [LucidePause, LucidePlay],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="campaign-scene" #host>
      <div class="campaign-scene-stage" role="img" aria-label="Illustration of Instagram and YouTube posts connecting to a sample campaign performance report">
        <svg class="campaign-scene-fallback" [class.scene-hidden]="ready()" viewBox="0 0 720 490" aria-hidden="true">
          <defs>
            <linearGradient id="scene-edge" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#abb1b8"/><stop offset="1" stop-color="#727c87"/></linearGradient>
            <linearGradient id="scene-thumb" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#f5b49e"/><stop offset="1" stop-color="#e44d2e"/></linearGradient>
            <filter id="scene-shadow" x="-30%" y="-40%" width="170%" height="190%"><feGaussianBlur stdDeviation="12"/></filter>
          </defs>
          <g class="scene-orbits" fill="none" stroke-width="1">
            <ellipse cx="365" cy="246" rx="278" ry="177" transform="rotate(-13 365 246)"/>
            <ellipse cx="365" cy="246" rx="240" ry="150" transform="rotate(-13 365 246)" stroke-dasharray="2 7"/>
          </g>
          <g class="scene-wires" fill="none" stroke-width="2" stroke-linecap="round">
            <path d="M249 155 C294 155 291 204 350 204 M247 326 C292 326 300 273 350 273"/>
          </g>
          <g transform="translate(50 102) skewY(-5)">
            <rect x="5" y="8" width="205" height="105" rx="12" fill="url(#scene-edge)"/>
            <rect class="scene-face" width="205" height="105" rx="12"/>
            <rect x="13" y="14" width="57" height="77" rx="7" fill="url(#scene-thumb)"/>
            <path d="M13 74 L34 48 L49 63 L70 43 V84 Q70 91 63 91 H20 Q13 91 13 84Z" fill="#f5c6b3" opacity=".8"/>
            <circle cx="42" cy="51" r="12" fill="#fff" opacity=".92"/><path d="M39 45 L48 51 L39 57Z" fill="#e44d2e"/>
            <text class="scene-muted" x="82" y="29" font-size="9" font-weight="700" letter-spacing="1">INSTAGRAM</text>
            <text class="scene-ink" x="82" y="49" font-size="13" font-weight="700">Launch reel</text>
            <text class="scene-muted" x="82" y="70" font-size="11">Public post</text>
          </g>
          <g transform="translate(52 271) skewY(-5)">
            <rect x="5" y="8" width="205" height="96" rx="12" fill="url(#scene-edge)"/>
            <rect class="scene-face" width="205" height="96" rx="12"/>
            <rect x="13" y="13" width="55" height="70" rx="7" fill="#d9dfe5"/>
            <path d="M13 68 L32 41 L47 57 L68 35 V76 Q68 83 61 83 H20 Q13 83 13 76Z" fill="#a8b3bf"/>
            <circle cx="40" cy="47" r="11" fill="#fff"/><path d="M37 42 L45 47 L37 52Z" fill="#56616d"/>
            <text class="scene-muted" x="80" y="27" font-size="9" font-weight="700" letter-spacing="1">YOUTUBE</text>
            <text class="scene-ink" x="80" y="47" font-size="13" font-weight="700">First look</text>
            <text class="scene-muted" x="80" y="67" font-size="11">Public video</text>
          </g>
          <g transform="translate(327 133) skewY(-5)">
            <rect x="6" y="10" width="330" height="222" rx="16" fill="#18202b" opacity=".16" filter="url(#scene-shadow)"/>
            <rect x="5" y="8" width="330" height="222" rx="16" fill="url(#scene-edge)"/>
            <rect class="scene-face" width="330" height="222" rx="16"/>
            <circle cx="23" cy="24" r="4" fill="#e44d2e"/><text class="scene-muted" x="34" y="28" font-size="10" font-weight="700" letter-spacing="1.3">CAMPAIGN OVERVIEW</text>
            <path class="scene-divider" d="M18 42 H312 M18 153 H312"/>
            <text class="scene-ink" x="20" y="71" font-size="22" font-weight="700">Summer launch</text>
            <text class="scene-muted" x="20" y="92" font-size="11">Total views</text><text class="scene-ink" x="20" y="123" font-size="26" font-weight="700">1.24M</text>
            <path d="M130 138 L150 129 168 132 188 114 204 119 223 100 241 105 264 86 285 91 309 72 V143 H130Z" fill="#e44d2e" opacity=".10"/>
            <path d="M130 138 L150 129 168 132 188 114 204 119 223 100 241 105 264 86 285 91 309 72" fill="none" stroke="#e44d2e" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
            <text class="scene-muted" x="20" y="179" font-size="10">8 deliverables</text><text class="scene-muted" x="117" y="179" font-size="10">4 creators</text>
            <circle cx="243" cy="176" r="4" fill="#168252"/><text class="scene-muted" x="253" y="180" font-size="10">Updated</text>
          </g>
          <circle cx="293" cy="187" r="6" fill="#e44d2e"/><circle cx="294" cy="296" r="4" fill="#e44d2e"/>
        </svg>
        <canvas #canvas [class.scene-visible]="ready()" aria-hidden="true"></canvas>
      </div>
      <div class="scene-caption"><span>Illustrative campaign data</span>
        @if (ready() && !reducedMotion()) {
          <button type="button" class="scene-motion-toggle" (click)="toggleMotion()" [attr.aria-label]="playing() ? 'Pause illustration animation' : 'Play illustration animation'" [attr.aria-pressed]="!playing()">
            @if (playing()) { <svg lucidePause [size]="15" aria-hidden="true"></svg> } @else { <svg lucidePlay [size]="15" aria-hidden="true"></svg> }
          </button>
        }
      </div>
    </div>
  `
})
export class CampaignSceneComponent implements AfterViewInit, OnDestroy {
  @ViewChild('host', { static: true }) private host!: ElementRef<HTMLElement>;
  @ViewChild('canvas', { static: true }) private canvas!: ElementRef<HTMLCanvasElement>;
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly theme = inject(ThemeService);
  readonly ready = signal(false);
  readonly playing = signal(true);
  readonly reducedMotion = signal(false);
  private scene?: CampaignScene;
  private observer?: IntersectionObserver;
  private resize?: ResizeObserver;
  private media?: MediaQueryList;
  private visible = false;
  private loading = false;
  private destroyed = false;
  private readonly motionChanged = () => {
    this.reducedMotion.set(this.media?.matches ?? false);
    if (this.visible && !this.reducedMotion()) void this.load();
    this.updatePlayback();
  };
  private readonly visibilityChanged = () => this.updatePlayback();
  private readonly contextLost = () => {
    this.ready.set(false);
    this.scene?.dispose();
    this.scene = undefined;
  };

  constructor() {
    effect(() => { const theme = this.theme.theme(); this.scene?.setTheme(theme); });
  }

  ngAfterViewInit(): void {
    if (!this.browser) return;
    this.media = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.motionChanged();
    this.media.addEventListener('change', this.motionChanged);
    this.canvas.nativeElement.addEventListener('webglcontextlost', this.contextLost);
    document.addEventListener('visibilitychange', this.visibilityChanged);
    if ('IntersectionObserver' in window) {
      this.observer = new IntersectionObserver(entries => {
        this.visible = entries[0]?.isIntersecting ?? false;
        if (this.visible && !this.reducedMotion()) void this.load();
        this.updatePlayback();
      }, { rootMargin: '120px' });
      this.observer.observe(this.host.nativeElement);
    } else { this.visible = true; if (!this.reducedMotion()) void this.load(); }
    if ('ResizeObserver' in window) {
      this.resize = new ResizeObserver(() => this.scene?.resize());
      this.resize.observe(this.host.nativeElement);
    }
  }

  private async load(): Promise<void> {
    if (this.loading || this.destroyed) return;
    this.loading = true;
    try {
      const { createCampaignScene } = await import('./campaign-scene');
      if (this.destroyed) return;
      this.scene = createCampaignScene(this.canvas.nativeElement, this.theme.theme());
      this.ready.set(true);
      this.updatePlayback();
    } catch {
      // The accessible SVG remains available when WebGL is unavailable.
      this.ready.set(false);
    }
  }

  toggleMotion(): void { this.playing.update(value => !value); this.updatePlayback(); }
  private updatePlayback(): void {
    if (this.browser) this.scene?.setPlaying(this.visible && !document.hidden && this.playing() && !this.reducedMotion());
  }
  ngOnDestroy(): void {
    this.destroyed = true;
    this.observer?.disconnect(); this.resize?.disconnect(); this.scene?.dispose();
    this.canvas.nativeElement.removeEventListener('webglcontextlost', this.contextLost);
    this.media?.removeEventListener('change', this.motionChanged);
    if (this.browser) document.removeEventListener('visibilitychange', this.visibilityChanged);
  }
}
