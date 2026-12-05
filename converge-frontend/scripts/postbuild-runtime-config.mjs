import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const browserDir = resolve(process.cwd(), 'dist/converge-frontend/browser');
const configPath = resolve(browserDir, 'config.js');
const headersPath = resolve(browserDir, '_headers');

if (!existsSync(configPath)) {
  console.error('[postbuild-runtime-config] Missing dist/converge-frontend/browser/config.js');
  process.exit(1);
}

const productionApiUrl = 'https://converge-lcl5.onrender.com/api';
const stagingApiUrl = 'https://converge-staging-api-kag6.onrender.com/api';
const productionSiteUrl = 'https://converge-etp.pages.dev';
const stagingBranch = process.env.CONVERGE_STAGING_BRANCH || 'codex/converge-staging';
const stagingBranchAlias = stagingBranch.toLowerCase().replace(/[^a-z0-9-]/g, '-');
const isStaging = process.env.CF_PAGES_BRANCH === stagingBranch;

const apiUrl = (process.env.CONVERGE_API_URL || (isStaging
  ? stagingApiUrl
  : productionApiUrl)).trim().replace(/\/+$/, '');
const siteUrl = (process.env.CONVERGE_SITE_URL || (isStaging
  ? `https://${stagingBranchAlias}.converge-etp.pages.dev`
  : productionSiteUrl)).trim().replace(/\/+$/, '');

for (const [label, value] of [['API', apiUrl], ['site', siteUrl]]) {
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    console.error(`[postbuild-runtime-config] Invalid ${label} URL`);
    process.exit(1);
  }
  if (parsed.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(parsed.hostname)) {
    console.error(`[postbuild-runtime-config] ${label} URL must use HTTPS`);
    process.exit(1);
  }
}

writeFileSync(
  configPath,
  `// Generated at build time. Values are public URLs, never secrets.\n` +
    `window.__CONVERGE_API_URL__ = ${JSON.stringify(apiUrl)};\n` +
    `window.__CONVERGE_SITE_URL__ = ${JSON.stringify(siteUrl)};\n`,
  'utf8'
);

if (isStaging && existsSync(headersPath)) {
  const apiOrigin = new URL(apiUrl).origin;
  const headers = readFileSync(headersPath, 'utf8');
  const updated = headers.replaceAll(new URL(productionApiUrl).origin, apiOrigin);
  if (updated !== headers) writeFileSync(headersPath, updated, 'utf8');
}

console.log(`[postbuild-runtime-config] Built ${isStaging ? 'staging' : 'production/local'} frontend config.`);
