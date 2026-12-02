export interface SharedReelItem {
  url: string;
  handle?: string;
}

export const REEL_SHARE_QUEUE_KEY = 'converge_shared_reels_v1';

function normalizedKey(rawUrl: string): string {
  return (rawUrl || '').trim().toLowerCase().replace(/[?#].*$/, '').replace(/\/$/, '');
}

function cleanHandle(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const handle = value.trim().replace(/^@+/, '').toLowerCase();
  return /^[a-z0-9._]{1,30}$/.test(handle) ? handle : undefined;
}

function canonicalizeInstagramReel(rawUrl: string, suppliedHandle?: unknown): SharedReelItem | null {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase();
    if (!['instagram.com', 'www.instagram.com', 'm.instagram.com', 'instagr.am', 'www.instagr.am'].includes(host)) return null;
    if (parsed.protocol !== 'https:') return null;
    const match = parsed.pathname.match(/^\/(?:([a-z0-9._]{1,30})\/)?reels?\/([a-z0-9_-]{4,64})\/?$/i);
    if (!match) return null;
    return {
      url: `https://www.instagram.com/reel/${match[2]}/`,
      handle: cleanHandle(match[1]) || cleanHandle(suppliedHandle)
    };
  } catch {
    return null;
  }
}

function normalizeStoredItem(value: unknown): SharedReelItem | null {
  if (typeof value === 'string') return canonicalizeInstagramReel(value);
  if (!value || typeof value !== 'object') return null;
  const item = value as { url?: unknown; handle?: unknown };
  if (typeof item.url !== 'string') return null;
  return canonicalizeInstagramReel(item.url, item.handle);
}

export function readSharedReelItems(): SharedReelItem[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const stored = JSON.parse(localStorage.getItem(REEL_SHARE_QUEUE_KEY) || '[]');
    if (!Array.isArray(stored)) return [];
    const byUrl = new Map<string, SharedReelItem>();
    for (const raw of stored) {
      const item = normalizeStoredItem(raw);
      if (!item) continue;
      const key = normalizedKey(item.url);
      const existing = byUrl.get(key);
      if (!existing || (!existing.handle && item.handle)) byUrl.set(key, item);
    }
    return [...byUrl.values()];
  } catch {
    return [];
  }
}

/** Kept as a URL-only view for inbox badges and existing callers. */
export function readSharedReelQueue(): string[] {
  return readSharedReelItems().map(item => item.url);
}

export function enqueueSharedReels(items: SharedReelItem[]): { added: number; total: number } {
  const current = readSharedReelItems();
  const byUrl = new Map(current.map(item => [normalizedKey(item.url), item]));
  let added = 0;
  for (const raw of items) {
    const item = normalizeStoredItem(raw);
    if (!item) continue;
    const key = normalizedKey(item.url);
    const existing = byUrl.get(key);
    if (!existing) {
      byUrl.set(key, item);
      added++;
    } else if (!existing.handle && item.handle) {
      // A later share may include richer text for a Reel already in the inbox.
      byUrl.set(key, item);
    }
  }
  const next = [...byUrl.values()];
  if (typeof localStorage !== 'undefined') {
    try { localStorage.setItem(REEL_SHARE_QUEUE_KEY, JSON.stringify(next)); } catch { /* Keep the current page usable if storage is unavailable. */ }
  }
  return { added, total: next.length };
}

export function removeSharedReels(urls: string[]): string[] {
  const removed = new Set(urls.map(normalizedKey));
  const next = readSharedReelItems().filter(item => !removed.has(normalizedKey(item.url)));
  if (typeof localStorage !== 'undefined') {
    try { localStorage.setItem(REEL_SHARE_QUEUE_KEY, JSON.stringify(next)); } catch { /* Ignore a storage cleanup failure. */ }
  }
  return next.map(item => item.url);
}

export function clearSharedReelQueue(): void {
  if (typeof localStorage === 'undefined') return;
  try { localStorage.removeItem(REEL_SHARE_QUEUE_KEY); } catch { /* Ignore a storage cleanup failure. */ }
}

function extractSharedHandle(values: string[]): string | undefined {
  const text = values.join('\n');
  const contextual = [
    /\b(?:reel|post|video)\s+(?:by|from)\s+@?([a-z0-9._]{1,30})\b/i,
    /\b(?:by|from)\s+@([a-z0-9._]{1,30})\b/i
  ];
  for (const pattern of contextual) {
    const match = text.match(pattern);
    const handle = cleanHandle(match?.[1]);
    if (handle) return handle;
  }

  // Instagram sometimes puts only one @handle in the share text without a label.
  const mentions = [...text.matchAll(/(?:^|[^a-z0-9._])@([a-z0-9._]{1,30})\b/gi)]
    .map(match => cleanHandle(match[1]))
    .filter((handle): handle is string => !!handle);
  const unique = [...new Set(mentions)];
  return unique.length === 1 ? unique[0] : undefined;
}

/** Extract Reel URLs and preserve creator identity when Instagram includes it in its URL or share text. */
export function extractInstagramShareItems(values: string[]): SharedReelItem[] {
  const found = new Map<string, SharedReelItem>();
  const sharedHandle = extractSharedHandle(values);
  for (const value of values) {
    const candidates = value.match(/https?:\/\/[^\s<>"']+/gi) || [];
    for (const candidate of candidates) {
      const cleaned = candidate.replace(/[),.;!\]}]+$/, '');
      const item = canonicalizeInstagramReel(cleaned, sharedHandle);
      if (!item) continue;
      const key = normalizedKey(item.url);
      const existing = found.get(key);
      if (!existing || (!existing.handle && item.handle)) found.set(key, item);
    }
  }
  return [...found.values()];
}

/** URL-only helper retained for callers that do not need share metadata. */
export function extractInstagramReelUrls(values: string[]): string[] {
  return extractInstagramShareItems(values).map(item => item.url);
}
