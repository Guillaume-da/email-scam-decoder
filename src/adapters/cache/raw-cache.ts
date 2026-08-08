import { browser } from 'wxt/browser';

/**
 * Cache et limitation de débit — imposés par le mode d'analyse automatique.
 *
 * L'analyse se déclenche à l'ouverture de chaque message. Sans cache, relire un fil déclenche
 * autant de requêtes qu'il y a d'ouvertures, sur toute la base d'utilisateurs. C'est un volume
 * qu'aucun webmail n'a de raison de tolérer, et qui n'apporte rien : le brut d'un message ne
 * change pas.
 *
 * Deux niveaux. Le cache mémoire sert le cas fréquent — relire un message du fil courant — sans
 * repasser par la boucle d'événements : mesuré sur Gmail, un aller-retour `storage.local` coûte
 * 60 à 180 ms, non pas par lenteur du stockage mais parce que la réponse attend derrière le rendu
 * du webmail sur le fil principal. Le cache persistant sert les sessions suivantes.
 *
 * Ce module est commun à tous les adaptateurs : il ne connaît aucun webmail, seulement la forme de
 * la clé qui les distingue (`cacheKey`).
 */

const CACHE_PREFIX = 'raw:';
/** Index séparé `messageKey -> fetchedAt`, pour ne jamais charger les bruts afin de les trier. */
const INDEX_KEY = 'raw-index-v3';
/**
 * Les index des formes de clé précédentes. Ils ne sont plus lus, seulement effacés : voir
 * `forgetLegacyCache`.
 *
 * `raw-index` datait d'avant l'index de compte, `raw-index-v2` d'avant le préfixe de fournisseur.
 */
const LEGACY_INDEX_KEYS = ['raw-index', 'raw-index-v2'] as const;
const MAX_ENTRIES = 50;
const MAX_MEMORY_ENTRIES = 10;
/**
 * Intervalle minimal entre deux requêtes réseau, en millisecondes.
 *
 * Calibré sur Gmail (ADR 001) et appliqué à tous les adaptateurs. Si un second webmail demandait
 * un espacement différent, cette valeur deviendrait un paramètre de l'adaptateur — elle n'a rien
 * d'universel, elle a seulement été mesurée une fois.
 */
const MIN_INTERVAL_MS = 400;

/**
 * Trois bornes, parce qu'un compte d'entrées n'en est pas une.
 *
 * `MAX_ENTRIES` limitait le nombre de messages, jamais leur taille : une seule pièce jointe
 * volumineuse pouvait occuper `storage.local` à elle seule. Et rien n'expirait — un message analysé
 * une fois restait jusqu'à ce que cinquante autres l'aient chassé, c'est-à-dire potentiellement
 * pour toujours. Pour du courrier conservé sur le disque de quelqu'un, une date de péremption n'est
 * pas un détail d'implémentation.
 *
 * Les tailles se comptent en octets du brut. `storage.local` sérialise en JSON, donc un octet haut
 * peut en coûter deux : les plafonds ci-dessous sont pris avec cette marge, sous le quota de 10 Mo
 * de `storage.local` — l'extension ne demande pas `unlimitedStorage` et ne le demandera pas.
 */
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_ENTRY_BYTES = 512 * 1024;
const MAX_TOTAL_BYTES = 4 * 1024 * 1024;

/** Ce que l'index retient d'un brut, sans jamais le charger : sa date et son poids. */
type Entry = { at: number; bytes: number };
type Index = Record<string, Entry>;

/** L'index vient de `storage.local` : rien ne garantit sa forme, surtout après une mise à jour. */
function toEntry(value: unknown): Entry | null {
  if (typeof value !== 'object' || value === null) return null;
  const { at, bytes } = value as Partial<Entry>;
  if (typeof at !== 'number' || typeof bytes !== 'number') return null;
  return { at, bytes };
}

/**
 * Un index sans prototype.
 *
 * Les clés viennent de `storage.local` et servent d'index dans un objet. Sur un objet ordinaire,
 * `index['__proto__'] = entry` ne crée pas de propriété : il change le prototype. Seule l'extension
 * écrit ce stockage, donc rien de tout cela n'est atteignable par un message — mais c'est un
 * invariant qui tient à la fenêtre d'à côté, et le supprimer coûte un appel.
 */
function emptyIndex(): Index {
  return Object.create(null) as Index;
}

function parseIndex(value: unknown): Index {
  const index = emptyIndex();
  if (typeof value !== 'object' || value === null) return index;

  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    const entry = toEntry(raw);
    if (entry !== null) index[key] = entry;
  }
  return index;
}

function isExpired(entry: Entry, now: number): boolean {
  return now - entry.at > MAX_AGE_MS;
}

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
 * Trois parties, chacune payée par un défaut réel ou anticipé.
 *
 * L'index de compte, d'abord : `permmsgid` n'est unique qu'à l'intérieur d'un compte. Deux comptes
 * ouverts dans le même navigateur — le cas courant que l'ADR 001 n'avait jamais pu tester —
 * pouvaient se voir répondre le brut l'un de l'autre. Le §2.2 interdit d'attribuer à un message les
 * preuves d'un autre : ce n'est pas une analyse dégradée, c'est un faux témoignage, et rien dans
 * l'interface ne l'aurait signalé.
 *
 * Le fournisseur, ensuite, pour la même raison d'un cran au-dessus : rien ne garantit qu'un
 * identifiant Gmail et un identifiant Outlook ne se ressemblent jamais, et ce cache est partagé
 * entre tous les webmails du registre. On ne laisse pas une collision dépendre de la chance.
 *
 * Aucune des trois parties ne contient de séparateur qui lui soit propre : le `:` d'un `msg-f:1806…`
 * est toujours à droite des deux premiers, la lecture reste sans ambiguïté.
 */
export function cacheKey(providerId: string, accountKey: string, messageId: string): string {
  return `${providerId}:${accountKey}:${messageId}`;
}

/**
 * Efface les caches des formes de clé précédentes.
 *
 * Leurs clés ne sont plus reconstructibles : plus rien ne les relira ni ne les évincera. Les
 * laisser, ce serait abandonner dans `storage.local` le contenu intégral de cinquante messages,
 * sans date de péremption et sans moyen d'y revenir — ce qu'aucune politique de confidentialité ne
 * pourrait décrire honnêtement.
 *
 * Ne pas tenter de distinguer les anciennes clés des nouvelles par leur forme : un `permmsgid`
 * contient déjà un `:` (`msg-f:1806…`). D'où l'index versionné, qui tranche sans ambiguïté.
 */
async function forgetLegacyCache(legacyIndexes: Record<string, unknown>): Promise<void> {
  const keys: string[] = [];
  for (const indexKey of LEGACY_INDEX_KEYS) {
    const legacy = legacyIndexes[indexKey];
    if (typeof legacy !== 'object' || legacy === null) continue;
    keys.push(...Object.keys(legacy).map((key) => CACHE_PREFIX + key), indexKey);
  }
  if (keys.length === 0) return;

  try {
    await browser.storage.local.remove(keys);
  } catch {
    /* on réessaiera au prochain démarrage ; aucune analyse n'en dépend */
  }
}

function loadIndex(): Promise<Index> {
  // Tous les index en une lecture : le ménage des versions précédentes ne coûte pas d'aller-retour.
  indexPromise ??= browser.storage.local
    .get([INDEX_KEY, ...LEGACY_INDEX_KEYS])
    .then(async (stored) => {
      await forgetLegacyCache(stored);
      return parseIndex(stored[INDEX_KEY]);
    })
    .catch(() => emptyIndex());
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
  const entry = index[messageKey];
  // Une entrée périmée se comporte comme une absence. Elle sera effacée à la prochaine écriture ;
  // la lecture est sur le chemin critique et ne fait pas le ménage.
  if (entry === undefined || isExpired(entry, Date.now())) return null;

  const key = CACHE_PREFIX + messageKey;
  const stored = await browser.storage.local.get(key);
  const raw = stored[key] as string | undefined;
  if (raw === undefined) return null;

  remember(messageKey, raw);
  return raw;
}

/**
 * Choisit ce qui sort du cache pour respecter les trois bornes, du moins utile au plus utile.
 *
 * Les périmés d'abord, quel que soit leur rang : leur date est une promesse faite à l'utilisateur,
 * pas un critère de confort. Les plus anciens ensuite, tant que le nombre ou le volume dépasse.
 */
function selectEvictions(index: Index, now: number): string[] {
  const expired = Object.keys(index).filter((key) => isExpired(index[key] as Entry, now));
  const evicted = new Set(expired);

  const living = Object.entries(index)
    .filter(([key]) => !evicted.has(key))
    .sort((a, b) => a[1].at - b[1].at);

  let count = living.length;
  let bytes = living.reduce((total, [, entry]) => total + entry.bytes, 0);

  for (const [key, entry] of living) {
    if (count <= MAX_ENTRIES && bytes <= MAX_TOTAL_BYTES) break;
    evicted.add(key);
    count -= 1;
    bytes -= entry.bytes;
  }

  return [...evicted];
}

/**
 * Persiste le brut. **À ne pas attendre** : il est déjà en mémoire et déjà retourné à l'appelant,
 * bloquer dessus ajoutait jusqu'à 237 ms au chemin critique pour aucun gain.
 *
 * Un message trop volumineux n'est pas mis en cache. Il reste servi par le cache mémoire pour la
 * session en cours : le cas visé — une pièce jointe de plusieurs mégaoctets — est précisément celui
 * qu'il ne faut pas déposer sur le disque de l'utilisateur pour une semaine.
 */
export async function writeCached(messageKey: string, raw: string): Promise<void> {
  remember(messageKey, raw);

  const now = Date.now();
  const index = await loadIndex();

  const tooBig = raw.length > MAX_ENTRY_BYTES;
  if (!tooBig) index[messageKey] = { at: now, bytes: raw.length };
  else delete index[messageKey]; // une version antérieure a pu le stocker sous une autre borne

  const evicted = selectEvictions(index, now).filter((key) => key !== messageKey);
  for (const key of evicted) delete index[key];

  const written = tooBig ? {} : { [CACHE_PREFIX + messageKey]: raw };
  await browser.storage.local.set({ ...written, [INDEX_KEY]: index });

  const removed = tooBig ? [messageKey, ...evicted] : evicted;
  if (removed.length > 0) {
    await browser.storage.local.remove(removed.map((key) => CACHE_PREFIX + key));
  }
}

/**
 * Vide le cache mémoire quand un **autre contexte** a effacé le cache persistant.
 *
 * Sans cela, le bouton d'effacement mentait. Il vit dans la page d'options ; le content script
 * injecté dans Gmail est un contexte JavaScript séparé, avec sa propre instance de ce module et
 * donc sa propre `Map`. Le `memory.clear()` de `clearCache` ne vidait que celle de l'appelant —
 * qui est vide — pendant que l'onglet Gmail ouvert continuait de servir jusqu'à dix messages
 * bruts complets, `readCached` interrogeant la mémoire en premier.
 *
 * La disparition de la clé d'index est le signal : elle n'arrive qu'à l'effacement.
 */
export function watchForErase(): () => void {
  const handler = (changes: Record<string, { newValue?: unknown }>, area: string): void => {
    if (area !== 'local' || !(INDEX_KEY in changes)) return;
    if (changes[INDEX_KEY]?.newValue !== undefined) return;
    memory.clear();
    indexPromise = Promise.resolve(emptyIndex());
  };

  browser.storage.onChanged.addListener(handler);
  return () => browser.storage.onChanged.removeListener(handler);
}

/**
 * Efface tous les bruts conservés, et l'index avec.
 *
 * Sert au bouton d'effacement de la page d'options. Les autres contextes vident leur cache mémoire
 * en voyant disparaître la clé d'index — voir `watchForErase`.
 */
export async function clearCache(): Promise<void> {
  memory.clear();
  const index = await loadIndex();
  const keys = Object.keys(index);
  indexPromise = Promise.resolve(emptyIndex());
  await browser.storage.local.remove([
    ...keys.map((key) => CACHE_PREFIX + key),
    INDEX_KEY,
    ...LEGACY_INDEX_KEYS,
  ]);
}

/** Espace les requêtes réseau. À appeler juste avant le `fetch`. */
export async function throttle(): Promise<void> {
  const wait = MIN_INTERVAL_MS - (Date.now() - lastFetchAt);
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  lastFetchAt = Date.now();
}
