const REEL_SHARE_QUEUE_KEY = 'converge_shared_reels_v1';

function normalizedKey(rawUrl: string): string {
  return (rawUrl || '').trim().toLowerCase().replace(/[?#].*$/, '').replace(/\/$/, '');
}

export function readSharedReelQueue(): string[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const stored = JSON.parse(localStorage.getItem(REEL_SHARE_QUEUE_KEY) || '[]');
    if (!Array.isArray(stored)) return [];
    return [...new Set(stored.filter((item): item is string => typeof item === 'string' && /^https:\/\/(www\.)?instagram\.com\//i.test(item)))];
  } catch {
    return [];
  }
}

export function enqueueSharedReels(urls: string[]): { added: number; total: number } {
  const current = readSharedReelQueue();
  const known = new Set(current.map(normalizedKey));
  const next = [...current];
  for (const url of urls) {
    const key = normalizedKey(url);
    if (!key || known.has(key)) continue;
    known.add(key);
    next.push(url);
  }
  if (typeof localStorage !== 'undefined') {
    try { localStorage.setItem(REEL_SHARE_QUEUE_KEY, JSON.stringify(next)); } catch { /* Keep the current page usable if storage is unavailable. */ }
  }
  return { added: next.length - current.length, total: next.length };
}

export function removeSharedReels(urls: string[]): string[] {
  const removed = new Set(urls.map(normalizedKey));
  const next = readSharedReelQueue().filter(url => !removed.has(normalizedKey(url)));
  if (typeof localStorage !== 'undefined') {
    try { localStorage.setItem(REEL_SHARE_QUEUE_KEY, JSON.stringify(next)); } catch { /* Ignore a storage cleanup failure. */ }
  }
  return next;
}

export function clearSharedReelQueue(): void {
  if (typeof localStorage === 'undefined') return;
  try { localStorage.removeItem(REEL_SHARE_QUEUE_KEY); } catch { /* Ignore a storage cleanup failure. */ }
}

export function extractInstagramReelUrls(values: string[]): string[] {
  const found = new Set<string>();
  for (const value of values) {
    const candidates = value.match(/https?:\/\/[^\s<>"']+/gi) || [];
    for (const candidate of candidates) {
      const cleaned = candidate.replace(/[),.;!?\]}]+$/, '');
      try {
        const parsed = new URL(cleaned);
        const host = parsed.hostname.toLowerCase();
        if (!['instagram.com', 'www.instagram.com', 'm.instagram.com'].includes(host) || parsed.protocol !== 'https:') continue;
        const match = parsed.pathname.match(/^\/(?:[a-z0-9._]{1,30}\/)?reels?\/([a-z0-9_-]{4,64})\/?$/i);
        if (match) found.add(`https://www.instagram.com/reel/${match[1]}/`);
      } catch { /* Ignore unrelated or malformed shared text. */ }
    }
  }
  return [...found];
}
