import { browser } from 'wxt/browser';

/**
 * Cache et limitation de débit — imposés par le mode d'analyse automatique.
 *
 * L'analyse se déclenche à l'ouverture de chaque message. Sans cache, relire un fil déclenche
 * autant de requêtes `view=om` qu'il y a d'ouvertures, sur toute la base d'utilisateurs. C'est un
 * volume que Gmail n'a aucune raison de tolérer, et qui n'apporte rien : le brut d'un message ne
 * change pas.
 */

const CACHE_PREFIX = 'raw:';
const MAX_ENTRIES = 50;
/** Intervalle minimal entre deux requêtes réseau, en millisecondes. */
const MIN_INTERVAL_MS = 400;

type CacheEntry = { raw: string; fetchedAt: number };

let lastFetchAt = 0;

export async function readCached(messageKey: string): Promise<string | null> {
  const key = CACHE_PREFIX + messageKey;
  const stored = await browser.storage.local.get(key);
  const entry = stored[key] as CacheEntry | undefined;
  return entry?.raw ?? null;
}

export async function writeCached(messageKey: string, raw: string): Promise<void> {
  await browser.storage.local.set({
    [CACHE_PREFIX + messageKey]: { raw, fetchedAt: Date.now() } satisfies CacheEntry,
  });
  await evictOldest();
}

/** Le brut d'un message à pièces jointes pèse lourd : on borne le nombre d'entrées. */
async function evictOldest(): Promise<void> {
  const all = await browser.storage.local.get(null);
  const entries = Object.entries(all)
    .filter(([key]) => key.startsWith(CACHE_PREFIX))
    .map(([key, value]) => [key, (value as CacheEntry).fetchedAt ?? 0] as const)
    .sort((a, b) => a[1] - b[1]);

  const excess = entries.length - MAX_ENTRIES;
  if (excess > 0) {
    await browser.storage.local.remove(entries.slice(0, excess).map(([key]) => key));
  }
}

/** Espace les requêtes réseau. À appeler juste avant le `fetch`. */
export async function throttle(): Promise<void> {
  const wait = MIN_INTERVAL_MS - (Date.now() - lastFetchAt);
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  lastFetchAt = Date.now();
}
