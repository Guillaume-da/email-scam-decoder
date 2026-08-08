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

type ChangeHandler = (changes: Record<string, { newValue?: unknown }>, area: string) => void;

const { store, listeners } = vi.hoisted(() => ({
  store: new Map<string, unknown>(),
  listeners: new Set<(changes: Record<string, { newValue?: unknown }>, area: string) => void>(),
}));

/**
 * Le faux stockage émet `onChanged`, comme le vrai. C'est indispensable ici : la propagation de
 * l'effacement d'un contexte à l'autre passe par cet événement, et un mock muet la rendrait
 * intestable — c'est exactement le trou qui a laissé passer le défaut.
 */
function emit(changes: Record<string, { newValue?: unknown }>): void {
  for (const listener of listeners) listener(changes, 'local');
}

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
          for (const listener of listeners) {
            listener(
              Object.fromEntries(Object.entries(entries).map(([k, v]) => [k, { newValue: v }])),
              'local',
            );
          }
          return Promise.resolve();
        },
        remove: (keys: string | string[]) => {
          const wanted = typeof keys === 'string' ? [keys] : keys;
          for (const key of wanted) store.delete(key);
          for (const listener of listeners) {
            listener(
              Object.fromEntries(wanted.map((k) => [k, { newValue: undefined }])),
              'local',
            );
          }
          return Promise.resolve();
        },
      },
      onChanged: {
        addListener: (handler: ChangeHandler) => listeners.add(handler),
        removeListener: (handler: ChangeHandler) => listeners.delete(handler),
      },
    },
  },
}));

/**
 * Le module porte un cache mémoire et un index mémoïsé. Les réinitialiser entre deux lectures est
 * le seul moyen d'exercer le chemin persistant — celui qui traverse réellement `storage.local`.
 */
async function freshCache(): Promise<typeof import('../src/adapters/cache/raw-cache')> {
  vi.resetModules();
  return import('../src/adapters/cache/raw-cache');
}

beforeEach(() => {
  store.clear();
  listeners.clear();
});

describe('clé de cache multi-compte', () => {
  const PERM_MSG_ID = 'msg-f:1806422148123456789';

  it('sépare deux comptes qui ouvrent le même identifiant de message', async () => {
    const cache = await freshCache();
    await cache.writeCached(cache.cacheKey('gmail', '0', PERM_MSG_ID), 'BRUT DU COMPTE 0');
    await cache.writeCached(cache.cacheKey('gmail', '1', PERM_MSG_ID), 'BRUT DU COMPTE 1');

    // Relecture par un module neuf : le cache mémoire est vide, la réponse vient de storage.local.
    const reread = await freshCache();
    expect(await reread.readCached(reread.cacheKey('gmail', '0', PERM_MSG_ID))).toBe('BRUT DU COMPTE 0');
    expect(await reread.readCached(reread.cacheKey('gmail', '1', PERM_MSG_ID))).toBe('BRUT DU COMPTE 1');
  });

  it('fait porter l’index de compte par la clé', async () => {
    const cache = await freshCache();
    expect(cache.cacheKey('gmail', '0', PERM_MSG_ID)).toBe(`gmail:0:${PERM_MSG_ID}`);
    expect(cache.cacheKey('gmail', '2', PERM_MSG_ID)).not.toBe(
      cache.cacheKey('gmail', '0', PERM_MSG_ID),
    );
  });

  /**
   * Même précaution, un cran au-dessus.
   *
   * Le cache est commun à tous les adaptateurs du registre. Rien ne garantit qu'un identifiant de
   * message Outlook ne ressemblera jamais à un identifiant Gmail, et le §2.2 interdit d'attribuer à
   * un message les preuves d'un autre : la séparation ne peut pas reposer sur la chance.
   */
  it('sépare deux webmails qui emploieraient le même identifiant', async () => {
    const cache = await freshCache();
    await cache.writeCached(cache.cacheKey('gmail', '0', 'id-partage'), 'BRUT GMAIL');
    await cache.writeCached(cache.cacheKey('outlook', '0', 'id-partage'), 'BRUT OUTLOOK');

    const reread = await freshCache();
    expect(await reread.readCached(reread.cacheKey('gmail', '0', 'id-partage'))).toBe('BRUT GMAIL');
    expect(await reread.readCached(reread.cacheKey('outlook', '0', 'id-partage'))).toBe(
      'BRUT OUTLOOK',
    );
  });

  it('ne répond rien pour un compte qui n’a jamais vu ce message', async () => {
    const cache = await freshCache();
    await cache.writeCached(cache.cacheKey('gmail', '0', PERM_MSG_ID), 'BRUT DU COMPTE 0');

    const reread = await freshCache();
    expect(await reread.readCached(reread.cacheKey('gmail', '3', PERM_MSG_ID))).toBeNull();
  });
});

describe('bornes du cache', () => {
  const DAY_MS = 24 * 60 * 60 * 1000;

  it('oublie un brut passé sa date de péremption', async () => {
    const cache = await freshCache();
    const key = cache.cacheKey('gmail', '0', 'msg-f:vieux');
    await cache.writeCached(key, 'BRUT DE LA SEMAINE DERNIÈRE');

    // Vieillir l'entrée dans l'index plutôt que la date du système : le module lit `Date.now()`,
    // le test lui ment sur l'âge de l'entrée, ce qui revient au même sans horloge factice.
    const index = store.get('raw-index-v3') as Record<string, { at: number }>;
    (index[key] as { at: number }).at = Date.now() - 8 * DAY_MS;

    const reread = await freshCache();
    expect(await reread.readCached(key)).toBeNull();
  });

  it('garde un brut qui n’a pas atteint sa date', async () => {
    const cache = await freshCache();
    const key = cache.cacheKey('gmail', '0', 'msg-f:recent');
    await cache.writeCached(key, 'BRUT D’HIER');

    const index = store.get('raw-index-v3') as Record<string, { at: number }>;
    (index[key] as { at: number }).at = Date.now() - 6 * DAY_MS;

    const reread = await freshCache();
    expect(await reread.readCached(key)).toBe('BRUT D’HIER');
  });

  it('efface les périmés à la première écriture qui suit', async () => {
    const cache = await freshCache();
    const vieux = cache.cacheKey('gmail', '0', 'msg-f:vieux');
    await cache.writeCached(vieux, 'BRUT PÉRIMÉ');
    const index = store.get('raw-index-v3') as Record<string, { at: number }>;
    (index[vieux] as { at: number }).at = Date.now() - 30 * DAY_MS;

    const later = await freshCache();
    await later.writeCached(later.cacheKey('gmail', '0', 'msg-f:neuf'), 'BRUT NEUF');

    expect(store.has(`raw:${vieux}`)).toBe(false);
    expect(Object.keys(store.get('raw-index-v3') as object)).not.toContain(vieux);
  });

  it('refuse de déposer sur le disque un message trop volumineux', async () => {
    const cache = await freshCache();
    const key = cache.cacheKey('gmail', '0', 'msg-f:enorme');
    // Au-delà du plafond par message : le cas d'une pièce jointe de plusieurs mégaoctets.
    await cache.writeCached(key, 'X'.repeat(600 * 1024));

    expect(store.has(`raw:${key}`)).toBe(false);
    expect(Object.keys(store.get('raw-index-v3') as object)).not.toContain(key);

    // Mais l'onglet en cours le sert encore : le cache mémoire n'est pas concerné.
    expect(await cache.readCached(key)).toHaveLength(600 * 1024);
  });

  it('tient le budget d’octets en évinçant les plus anciens', async () => {
    const cache = await freshCache();
    const big = 'Y'.repeat(400 * 1024);

    // 12 x 400 Ko dépasse le budget total sans jamais atteindre la limite de 50 entrées :
    // c'est exactement ce qu'un plafond en nombre ne voyait pas.
    for (let n = 0; n < 12; n += 1) {
      await cache.writeCached(cache.cacheKey('gmail', '0', `msg-f:${n}`), big);
    }

    const index = store.get('raw-index-v3') as Record<string, { bytes: number }>;
    const total = Object.values(index).reduce((sum, entry) => sum + entry.bytes, 0);
    expect(total).toBeLessThanOrEqual(4 * 1024 * 1024);

    // Le dernier écrit survit, le premier a été évincé.
    expect(Object.keys(index)).toContain(cache.cacheKey('gmail', '0', 'msg-f:11'));
    expect(Object.keys(index)).not.toContain(cache.cacheKey('gmail', '0', 'msg-f:0'));
    expect(store.has(`raw:${cache.cacheKey('gmail', '0', 'msg-f:0')}`)).toBe(false);
  });
});

describe('effacement demandé par l’utilisateur', () => {
  it('ne laisse ni brut, ni index, ni réponse du cache mémoire', async () => {
    const cache = await freshCache();
    await cache.writeCached(cache.cacheKey('gmail', '0', 'msg-f:1'), 'BRUT UN');
    await cache.writeCached(cache.cacheKey('gmail', '1', 'msg-f:2'), 'BRUT DEUX');

    await cache.clearCache();

    expect([...store.keys()].filter((key) => key.startsWith('raw'))).toEqual([]);
    // Même l'onglet qui a demandé l'effacement ne doit plus servir ces bruts.
    expect(await cache.readCached(cache.cacheKey('gmail', '0', 'msg-f:1'))).toBeNull();
  });

  it('vide aussi le cache mémoire d’un onglet Gmail resté ouvert', async () => {
    // Le bouton vit dans la page d'options ; le content script est un autre contexte JS, avec sa
    // propre instance du module et sa propre Map. `memory.clear()` ne vide que celle de
    // l'appelant — c'est le defaut que ce test verrouille.
    const onglet = await freshCache();
    const options = await freshCache();

    const key = onglet.cacheKey('gmail', '0', 'msg-f:ouvert');
    await onglet.writeCached(key, 'BRUT EN MEMOIRE');
    onglet.watchForErase();

    await options.clearCache();

    expect(await onglet.readCached(key)).toBeNull();
  });

  it('ne vide pas la mémoire sur une écriture ordinaire', async () => {
    const onglet = await freshCache();
    const autre = await freshCache();

    const key = onglet.cacheKey('gmail', '0', 'msg-f:garde');
    await onglet.writeCached(key, 'BRUT CONSERVÉ');
    onglet.watchForErase();

    // Un autre contexte analyse un message : l'index change, mais rien n'est efface.
    await autre.writeCached(autre.cacheKey('gmail', '0', 'msg-f:autre'), 'AUTRE BRUT');

    expect(await onglet.readCached(key)).toBe('BRUT CONSERVÉ');
  });
});

describe('cache de la version précédente', () => {
  it('efface les bruts devenus inatteignables, et leur index avec', async () => {
    // État écrit par une version antérieure : la clé n'était que le `permmsgid`.
    store.set('raw-index', { 'msg-f:111': 1_000, 'msg-f:222': 2_000 });
    store.set('raw:msg-f:111', 'BRUT ORPHELIN 1');
    store.set('raw:msg-f:222', 'BRUT ORPHELIN 2');

    const cache = await freshCache();
    await cache.readCached(cache.cacheKey('gmail', '0', 'msg-f:333'));

    expect(store.has('raw:msg-f:111')).toBe(false);
    expect(store.has('raw:msg-f:222')).toBe(false);
    expect(store.has('raw-index')).toBe(false);
  });

  it('efface aussi l’index d’avant le préfixe de fournisseur', async () => {
    // État écrit par la 0.3.0 : la clé portait le compte et le message, pas le webmail. Les mêmes
    // entrées deviennent inatteignables au changement de forme, et rien ne les évincerait jamais.
    store.set('raw-index-v2', { '0:msg-f:111': { at: 1_000, bytes: 10 } });
    store.set('raw:0:msg-f:111', 'BRUT ORPHELIN V2');

    const cache = await freshCache();
    await cache.readCached(cache.cacheKey('gmail', '0', 'msg-f:333'));

    expect(store.has('raw:0:msg-f:111')).toBe(false);
    expect(store.has('raw-index-v2')).toBe(false);
  });

  it('laisse intact le cache de la version courante', async () => {
    const cache = await freshCache();
    await cache.writeCached(cache.cacheKey('gmail', '0', 'msg-f:444'), 'BRUT COURANT');
    store.set('raw-index', { 'msg-f:111': 1_000 });
    store.set('raw:msg-f:111', 'BRUT ORPHELIN');

    const reread = await freshCache();
    expect(await reread.readCached(reread.cacheKey('gmail', '0', 'msg-f:444'))).toBe('BRUT COURANT');
    expect(store.has('raw:msg-f:111')).toBe(false);
  });
});
