import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * L'effacement demandé par l'utilisateur, vu comme une promesse à tenir.
 *
 * La politique de confidentialité annonce un moyen d'effacer les données locales. Ce qui compte
 * n'est pas qu'un bouton existe, c'est qu'il ne laisse rien : le cache contient du courrier, le
 * carnet une liste de correspondants, les exclusions une autre. En laisser un seul debout viderait
 * la promesse de son sens, et personne ne s'en apercevrait.
 */

const { store, failing } = vi.hoisted(() => ({
  store: new Map<string, unknown>(),
  failing: new Set<string>(),
}));

vi.mock('wxt/browser', () => ({
  browser: {
    storage: {
      local: {
        get: (keys: string | string[]) => {
          const wanted = typeof keys === 'string' ? [keys] : keys;
          const found: Record<string, unknown> = {};
          for (const key of wanted) {
            if (store.has(key)) found[key] = store.get(key);
          }
          return Promise.resolve(found);
        },
        set: (entries: Record<string, unknown>) => {
          for (const [key, value] of Object.entries(entries)) store.set(key, value);
          return Promise.resolve();
        },
        remove: (keys: string | string[]) => {
          const wanted = typeof keys === 'string' ? [keys] : keys;
          if (wanted.some((key) => failing.has(key))) {
            return Promise.reject(new Error('quota'));
          }
          for (const key of wanted) store.delete(key);
          return Promise.resolve();
        },
      },
    },
  },
}));

async function fresh(): Promise<{
  erase: typeof import('../src/adapters/storage/erase');
  cache: typeof import('../src/adapters/cache/raw-cache');
}> {
  vi.resetModules();
  return {
    erase: await import('../src/adapters/storage/erase'),
    cache: await import('../src/adapters/cache/raw-cache'),
  };
}

/** L'état d'une extension qui a servi : du courrier en cache, un carnet, des exclusions. */
async function seed(cache: typeof import('../src/adapters/cache/raw-cache')): Promise<void> {
  await cache.writeCached(cache.cacheKey('gmail', '0', 'msg-f:1'), 'BRUT UN');
  await cache.writeCached(cache.cacheKey('gmail', '1', 'msg-f:2'), 'BRUT DEUX');
  store.set('contact-book', {
    contacts: [{ address: 'sophie.marchand@nova-industrie.fr', messageCount: 12 }],
    domains: [{ domain: 'nova-industrie.fr', messageCount: 12 }],
  });
  store.set('preferences', {
    locale: 'en',
    exclusions: [{ kind: 'address', value: 'marc@exemple.fr', addedAt: '2026-08-01' }],
  });
}

beforeEach(() => {
  store.clear();
  failing.clear();
});

describe('effacement des données locales', () => {
  it('ne laisse aucune des trois familles de données', async () => {
    const { erase, cache } = await fresh();
    await seed(cache);
    expect(store.size).toBeGreaterThan(0);

    await erase.eraseLocalData();

    expect([...store.keys()]).toEqual([]);
  });

  it('efface le carnet et les exclusions, pas seulement le cache', async () => {
    const { erase, cache } = await fresh();
    await seed(cache);

    await erase.eraseLocalData();

    // Nommés un par un : un effacement qui oublierait le carnet passerait le test précédent
    // si le cache, lui, vidait bien toutes ses clés.
    expect(store.has('contact-book')).toBe(false);
    expect(store.has('preferences')).toBe(false);
  });

  it('poursuit l’effacement des autres espaces quand l’un échoue, et le signale', async () => {
    const { erase, cache } = await fresh();
    await seed(cache);
    failing.add('contact-book');

    await expect(erase.eraseLocalData()).rejects.toThrow();

    // Un échec partiel doit rester partiel : abandonner au premier refus laisserait du courrier
    // en cache alors que l'utilisateur a demandé son effacement.
    expect(store.has('preferences')).toBe(false);
    expect([...store.keys()].filter((key) => key.startsWith('raw'))).toEqual([]);
    expect(store.has('contact-book')).toBe(true);
  });
});
