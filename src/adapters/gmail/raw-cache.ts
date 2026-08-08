import { browser } from 'wxt/browser';

/**
 * Cache et limitation de débit — imposés par le mode d'analyse automatique.
 *
 * L'analyse se déclenche à l'ouverture de chaque message. Sans cache, relire un fil déclenche
 * autant de requêtes `view=om` qu'il y a d'ouvertures, sur toute la base d'utilisateurs. C'est un
 * volume que Gmail n'a aucune raison de tolérer, et qui n'apporte rien : le brut d'un message ne
 * change pas.
 *
 * Deux niveaux. Le cache mémoire sert le cas fréquent — relire un message du fil courant — sans
 * repasser par la boucle d'événements : mesuré sur Gmail, un aller-retour `storage.local` coûte
 * 60 à 180 ms, non pas par lenteur du stockage mais parce que la réponse attend derrière le rendu
 * de Gmail sur le fil principal. Le cache persistant sert les sessions suivantes.
 */

const CACHE_PREFIX = 'raw:';
/** Index séparé `messageKey -> fetchedAt`, pour ne jamais charger les bruts afin de les trier. */
const INDEX_KEY = 'raw-index-v2';
/**
 * L'index d'avant l'index de compte. Il n'est plus lu, seulement effacé : voir
 * `forgetLegacyCache`.
 */
const LEGACY_INDEX_KEY = 'raw-index';
const MAX_ENTRIES = 50;
const MAX_MEMORY_ENTRIES = 10;
/** Intervalle minimal entre deux requêtes réseau, en millisecondes. */
const MIN_INTERVAL_MS = 400;

type Index = Record<string, number>;

const memory = new Map<string, string>();
let lastFetchAt = 0;

/**
 * L'index est chargé une fois, au démarrage du content script, hors du chemin critique.
 *
 * Sans lui, chaque message jamais vu paie une lecture `storage.local` — 76 à 108 ms mesurés — pour
 * apprendre qu'il n'y a rien à lire. L'index tient en quelques centaines d'octets et répond seul.
 */
let indexPromise: Promise<Index> | null = null;

/**
 * Forme de la clé de cache, définie ici pour n'exister qu'une fois.
 *
 * L'index de compte en fait partie, et ce n'est pas une précaution de style : `permmsgid` n'est
 * unique qu'à l'intérieur d'un compte. Deux comptes ouverts dans le même navigateur — le cas
 * courant que l'ADR 001 n'avait jamais pu tester — pouvaient donc se voir répondre le brut l'un de
 * l'autre. Le §2.2 interdit d'attribuer à un message les preuves d'un autre : ce n'est pas une
 * analyse dégradée, c'est un faux témoignage, et rien dans l'interface ne l'aurait signalé.
 *
 * `readAccountIndex` ne rend que des chiffres : le `:` ne peut pas venir de là.
 */
export function cacheKey(accountIndex: string, permMsgId: string): string {
  return `${accountIndex}:${permMsgId}`;
}

/**
 * Efface le cache d'avant l'index de compte.
 *
 * Ses clés n'étaient que le `permmsgid` : plus rien ne sait les reconstruire, donc plus rien ne les
 * relira ni ne les évincera. Les laisser, ce serait abandonner dans `storage.local` le contenu
 * intégral de cinquante messages, sans date de péremption et sans moyen d'y revenir — ce qu'aucune
 * politique de confidentialité ne pourrait décrire honnêtement.
 *
 * Ne pas tenter de distinguer les anciennes clés des nouvelles par la présence d'un `:` : un
 * `permmsgid` en contient déjà un (`msg-f:1806…`). D'où l'index versionné, qui tranche sans
 * ambiguïté.
 */
async function forgetLegacyCache(legacy: Index | undefined): Promise<void> {
  if (legacy === undefined) return;
  try {
    await browser.storage.local.remove([
      ...Object.keys(legacy).map((key) => CACHE_PREFIX + key),
      LEGACY_INDEX_KEY,
    ]);
  } catch {
    /* on réessaiera au prochain démarrage ; aucune analyse n'en dépend */
  }
}

function loadIndex(): Promise<Index> {
  // Les deux index en une lecture : le ménage de la version précédente ne coûte pas d'aller-retour.
  indexPromise ??= browser.storage.local
    .get([INDEX_KEY, LEGACY_INDEX_KEY])
    .then(async (stored) => {
      await forgetLegacyCache(stored[LEGACY_INDEX_KEY] as Index | undefined);
      return (stored[INDEX_KEY] ?? {}) as Index;
    })
    .catch(() => ({}) as Index);
  return indexPromise;
}

/** Préchauffe l'index. Appelé au démarrage, jamais attendu par une analyse. */
export function warmUp(): void {
  void loadIndex();
}

function remember(messageKey: string, raw: string): void {
  memory.delete(messageKey); // réinsérer place la clé en fin : Map conserve l'ordre d'insertion
  memory.set(messageKey, raw);
  while (memory.size > MAX_MEMORY_ENTRIES) {
    const oldest = memory.keys().next();
    if (oldest.done) break;
    memory.delete(oldest.value);
  }
}

export async function readCached(messageKey: string): Promise<string | null> {
  const hot = memory.get(messageKey);
  if (hot !== undefined) return hot;

  const index = await loadIndex();
  if (!(messageKey in index)) return null;

  const key = CACHE_PREFIX + messageKey;
  const stored = await browser.storage.local.get(key);
  const raw = stored[key] as string | undefined;
  if (raw === undefined) return null;

  remember(messageKey, raw);
  return raw;
}

/**
 * Persiste le brut. **À ne pas attendre** : il est déjà en mémoire et déjà retourné à l'appelant,
 * bloquer dessus ajoutait jusqu'à 237 ms au chemin critique pour aucun gain.
 */
export async function writeCached(messageKey: string, raw: string): Promise<void> {
  remember(messageKey, raw);

  const index = await loadIndex();
  index[messageKey] = Date.now();

  const excess = Object.keys(index).length - MAX_ENTRIES;
  const evicted =
    excess > 0
      ? Object.entries(index)
          .sort((a, b) => a[1] - b[1])
          .slice(0, excess)
          .map(([key]) => key)
      : [];
  for (const key of evicted) delete index[key];

  await browser.storage.local.set({ [CACHE_PREFIX + messageKey]: raw, [INDEX_KEY]: index });
  if (evicted.length > 0) {
    await browser.storage.local.remove(evicted.map((key) => CACHE_PREFIX + key));
  }
}

/** Espace les requêtes réseau. À appeler juste avant le `fetch`. */
export async function throttle(): Promise<void> {
  const wait = MIN_INTERVAL_MS - (Date.now() - lastFetchAt);
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  lastFetchAt = Date.now();
}
