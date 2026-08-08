import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Le cache des bruts, vu par le seul défaut qu'il pouvait produire sans jamais se signaler.
 *
 * `permmsgid` n'est unique qu'à l'intérieur d'un compte Gmail. Tant que la clé de cache ne portait
 * que lui, deux comptes ouverts dans le même navigateur pouvaient se voir répondre le brut l'un de
 * l'autre : aucune erreur, un message RFC 822 valide, simplement pas le bon. L'interface aurait
 * alors affiché sous un message les en-têtes, les liens et le nom d'expéditeur d'un autre — ce que
 * le §2.2 interdit plus fermement encore qu'une absence d'analyse.
 *
 * L'ADR 001 avait laissé ce risque ouvert faute d'un second compte. Il se teste sans compte du tout.
 */

const { store } = vi.hoisted(() => ({ store: new Map<string, unknown>() }));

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
        remove: (keys: string[]) => {
          for (const key of keys) store.delete(key);
          return Promise.resolve();
        },
      },
    },
  },
}));

/**
 * Le module porte un cache mémoire et un index mémoïsé. Les réinitialiser entre deux lectures est
 * le seul moyen d'exercer le chemin persistant — celui qui traverse réellement `storage.local`.
 */
async function freshCache(): Promise<typeof import('../src/adapters/gmail/raw-cache')> {
  vi.resetModules();
  return import('../src/adapters/gmail/raw-cache');
}

beforeEach(() => {
  store.clear();
});

describe('clé de cache multi-compte', () => {
  const PERM_MSG_ID = 'msg-f:1806422148123456789';

  it('sépare deux comptes qui ouvrent le même identifiant de message', async () => {
    const cache = await freshCache();
    await cache.writeCached(cache.cacheKey('0', PERM_MSG_ID), 'BRUT DU COMPTE 0');
    await cache.writeCached(cache.cacheKey('1', PERM_MSG_ID), 'BRUT DU COMPTE 1');

    // Relecture par un module neuf : le cache mémoire est vide, la réponse vient de storage.local.
    const reread = await freshCache();
    expect(await reread.readCached(reread.cacheKey('0', PERM_MSG_ID))).toBe('BRUT DU COMPTE 0');
    expect(await reread.readCached(reread.cacheKey('1', PERM_MSG_ID))).toBe('BRUT DU COMPTE 1');
  });

  it('fait porter l’index de compte par la clé', async () => {
    const cache = await freshCache();
    expect(cache.cacheKey('0', PERM_MSG_ID)).toBe(`0:${PERM_MSG_ID}`);
    expect(cache.cacheKey('2', PERM_MSG_ID)).not.toBe(cache.cacheKey('0', PERM_MSG_ID));
  });

  it('ne répond rien pour un compte qui n’a jamais vu ce message', async () => {
    const cache = await freshCache();
    await cache.writeCached(cache.cacheKey('0', PERM_MSG_ID), 'BRUT DU COMPTE 0');

    const reread = await freshCache();
    expect(await reread.readCached(reread.cacheKey('3', PERM_MSG_ID))).toBeNull();
  });
});

describe('cache de la version précédente', () => {
  it('efface les bruts devenus inatteignables, et leur index avec', async () => {
    // État écrit par une version antérieure : la clé n'était que le `permmsgid`.
    store.set('raw-index', { 'msg-f:111': 1_000, 'msg-f:222': 2_000 });
    store.set('raw:msg-f:111', 'BRUT ORPHELIN 1');
    store.set('raw:msg-f:222', 'BRUT ORPHELIN 2');

    const cache = await freshCache();
    await cache.readCached(cache.cacheKey('0', 'msg-f:333'));

    expect(store.has('raw:msg-f:111')).toBe(false);
    expect(store.has('raw:msg-f:222')).toBe(false);
    expect(store.has('raw-index')).toBe(false);
  });

  it('laisse intact le cache de la version courante', async () => {
    const cache = await freshCache();
    await cache.writeCached(cache.cacheKey('0', 'msg-f:444'), 'BRUT COURANT');
    store.set('raw-index', { 'msg-f:111': 1_000 });
    store.set('raw:msg-f:111', 'BRUT ORPHELIN');

    const reread = await freshCache();
    expect(await reread.readCached(reread.cacheKey('0', 'msg-f:444'))).toBe('BRUT COURANT');
    expect(store.has('raw:msg-f:111')).toBe(false);
  });
});
