import { Injectable, inject } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { Meta, Title } from '@angular/platform-browser';

export const DEFAULT_SITE_URL = 'https://converge-etp.pages.dev';

export interface SeoPageConfig {
  title: string;
  description: string;
  path: string;
  robots?: string;
  ogType?: 'website' | 'article';
  ogImage?: string;
  ogImageAlt?: string;
}

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly doc = inject(DOCUMENT);

  getSiteUrl(): string {
    if (typeof window !== 'undefined') {
      const configured = String((window as any).__CONVERGE_SITE_URL__ || '').trim().replace(/\/+$/, '');
      if (configured) return configured;
    }
    return DEFAULT_SITE_URL;
  }

  buildCanonicalUrl(path: string): string {
    const base = this.getSiteUrl();
    const clean = path.startsWith('/') ? path : `/${path}`;
    if (clean === '/' || clean === '') return `${base}/`;
    return `${base}${clean.replace(/\/+$/, '')}`;
  }

  update(config: SeoPageConfig): void {
    const canonicalUrl = this.buildCanonicalUrl(config.path);
    const robots = config.robots || 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
    const ogImage = config.ogImage || `${this.getSiteUrl()}/og-converge.png`;
    const ogImageAlt = config.ogImageAlt || 'Converge — Live Creator Campaign Analytics for Brands & Agencies';

    this.title.setTitle(config.title);
    this.meta.updateTag({ name: 'description', content: config.description });
    this.meta.updateTag({ name: 'robots', content: robots });

    // Open Graph
    this.meta.updateTag({ property: 'og:site_name', content: 'Converge' });
    this.meta.updateTag({ property: 'og:type', content: config.ogType || 'website' });
    this.meta.updateTag({ property: 'og:title', content: config.title });
    this.meta.updateTag({ property: 'og:description', content: config.description });
    this.meta.updateTag({ property: 'og:url', content: canonicalUrl });
    this.meta.updateTag({ property: 'og:image', content: ogImage });
    this.meta.updateTag({ property: 'og:image:alt', content: ogImageAlt });

    // Twitter / X Card
    this.meta.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
    this.meta.updateTag({ name: 'twitter:title', content: config.title });
    this.meta.updateTag({ name: 'twitter:description', content: config.description });
    this.meta.updateTag({ name: 'twitter:image', content: ogImage });

    this.setCanonicalLink(canonicalUrl);
  }

  setCanonicalLink(url: string): void {
    let link = this.doc.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = this.doc.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.doc.head.appendChild(link);
    }
    link.setAttribute('href', url);
  }

  setJsonLd(id: string, schema: Record<string, unknown> | Record<string, unknown>[]): void {
    const scriptId = `cv-ld-${id}`;
    let script = this.doc.getElementById(scriptId) as HTMLScriptElement | null;
    if (!script) {
      script = this.doc.createElement('script');
      script.type = 'application/ld+json';
      script.id = scriptId;
      this.doc.head.appendChild(script);
    }
    script.textContent = JSON.stringify(schema);
  }

  clearJsonLd(id: string): void {
    const script = this.doc.getElementById(`cv-ld-${id}`);
    if (script && script.parentNode) {
      script.parentNode.removeChild(script);
    }
  }
}
