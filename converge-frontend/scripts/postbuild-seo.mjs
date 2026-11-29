import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const browserDir = resolve(process.cwd(), 'dist/converge-frontend/browser');

// Flatten Angular's <route>/index.html directories to <route>.html so Cloudflare Pages
// serves /auth, /privacy, /terms, and /404 directly with HTTP 200 (or 404 for 404.html)
// without a 308 trailing-slash redirect that would conflict with canonical URLs.
const flattenRoutes = ['auth', 'privacy', 'terms', 'legal', '404'];
for (const route of flattenRoutes) {
  const dirPath = resolve(browserDir, route);
  const nestedIndex = resolve(dirPath, 'index.html');
  const flatHtml = resolve(browserDir, `${route}.html`);
  if (existsSync(nestedIndex)) {
    copyFileSync(nestedIndex, flatHtml);
    rmSync(dirPath, { recursive: true, force: true });
    console.log(`[postbuild-seo] Flattened /${route}/index.html -> ${route}.html`);
  }
}

// Compute exact SHA-256 CSP hashes for Angular SSR / Beasties inline executable scripts
// so Cloudflare Pages enforces strict script-src without requiring 'unsafe-inline'.
const htmlFiles = [
  'index.html',
  'index.csr.html',
  'auth.html',
  'privacy.html',
  'terms.html',
  'legal.html',
  '404.html'
];

const inlineScriptHashes = new Set();
for (const rel of htmlFiles) {
  const full = resolve(browserDir, rel);
  if (!existsSync(full)) continue;
  const html = readFileSync(full, 'utf8');
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attrs = match[1] || '';
    const body = match[2] || '';
    if (/\bsrc\s*=/i.test(attrs)) continue;
    if (/\btype\s*=\s*["']application\/(ld\+json|json)["']/i.test(attrs)) continue;
    if (!body.trim()) continue;
    const digest = createHash('sha256').update(body, 'utf8').digest('base64');
    inlineScriptHashes.add(`'sha256-${digest}'`);
  }
}

const headersPath = resolve(browserDir, '_headers');
if (existsSync(headersPath) && inlineScriptHashes.size > 0) {
  const headersRaw = readFileSync(headersPath, 'utf8');
  const hashClause = [...inlineScriptHashes].join(' ');
  const updatedHeaders = headersRaw.replace(
    /script-src\s+([^;]+);/,
    (_full, existing) => `script-src ${existing.trim()} ${hashClause};`
  );
  if (updatedHeaders !== headersRaw) {
    writeFileSync(headersPath, updatedHeaders, 'utf8');
    console.log(`[postbuild-seo] Added ${inlineScriptHashes.size} SHA-256 CSP script hash(es) to dist/_headers`);
  }
}

const requiredFiles = [
  'index.html',
  'index.csr.html',
  'auth.html',
  'privacy.html',
  'terms.html',
  '404.html',
  'robots.txt',
  'sitemap.xml',
  '_redirects',
  '_headers'
];

const missing = [];
for (const rel of requiredFiles) {
  const full = resolve(browserDir, rel);
  if (!existsSync(full)) {
    missing.push(rel);
  } else {
    const kb = (statSync(full).size / 1024).toFixed(1);
    console.log(`[postbuild-seo] OK  ${rel} (${kb} kB)`);
  }
}

if (missing.length > 0) {
  console.error('[postbuild-seo] Missing expected SEO output files:', missing.join(', '));
  process.exit(1);
}
