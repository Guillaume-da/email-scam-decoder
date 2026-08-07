import {
  ALLOWED_IDENTIFIER_RANGES,
  CONFUSABLES,
  CONFUSABLE_SEQUENCES,
} from './generated/confusables';

/**
 * Les deux primitives du §H.1 — squelette et script résolu.
 *
 * Tout le sous-système H repose là-dessus. L'approche naïve — une table
 * `{ 'а': 'a', 'о': 'o' }` et un test de mélange latin/cyrillique — échoue sur trois plans :
 * la couverture (les substituts ne sont pas que cyrilliques), les faux positifs (un message
 * entièrement en grec, un ZWNJ persan grammaticalement obligatoire), et la pédagogie (« caractère
 * suspect » n'apprend rien).
 *
 * UTS #39 fournit exactement les outils nécessaires, et c'est ce qui est implémenté ici.
 */

/** Scripts susceptibles d'apparaître dans une imitation ou un texte légitime (§H.7). */
const SCRIPTS = [
  'Latin',
  'Cyrillic',
  'Greek',
  'Han',
  'Arabic',
  'Hebrew',
  'Hiragana',
  'Katakana',
  'Hangul',
  'Cherokee',
  'Armenian',
  'Coptic',
  'Canadian_Aboriginal',
  'Lisu',
  'Thai',
  'Devanagari',
  'Bengali',
  'Tamil',
  'Georgian',
] as const;

const SCRIPT_PATTERNS = new Map(
  SCRIPTS.map((script) => [script, new RegExp(`\\p{Script_Extensions=${script}}`, 'u')] as const),
);

/**
 * Ensemble des scripts d'un caractère, hors `Common` et `Inherited`.
 *
 * On lit `Script_Extensions` et non `Script` : les caractères partagés entre plusieurs écritures —
 * chiffres, ponctuation, certaines lettres — appartiennent formellement à `Common`, et les traiter
 * comme un script à part ferait de `a1` un mot multi-script.
 */
/**
 * Mémoïsation par caractère.
 *
 * `scriptsOf` teste dix-neuf expressions régulières Unicode. Sur un corps de 100 ko, `H1` l'appelle
 * une fois par caractère : mesuré à 81 ms avant ce cache, 3 ms après. Le domaine des clés est borné
 * par nature — les caractères distincts d'un message se comptent en centaines, pas en milliers.
 */
const scriptCache = new Map<string, Set<string>>();

export function scriptsOf(character: string): Set<string> {
  const cached = scriptCache.get(character);
  if (cached !== undefined) return cached;

  const scripts = new Set<string>();
  for (const [name, pattern] of SCRIPT_PATTERNS) {
    if (pattern.test(character)) scripts.add(name);
  }

  scriptCache.set(character, scripts);
  return scripts;
}

/**
 * Un mot mélange-t-il des écritures ? Intersection vide = oui.
 *
 * **Le raisonnement porte sur le mot, jamais sur le message.** Un message peut légitimement
 * contenir du grec, du latin et de l'arabe ; un *mot* qui mélange cyrillique et latin n'a
 * pratiquement aucune justification. C'est cette distinction qui rend la règle utilisable, et son
 * absence qui rend les implémentations naïves inexploitables.
 */
export function isMixedScript(token: string): boolean {
  let common: Set<string> | null = null;

  for (const character of token) {
    const scripts = scriptsOf(character);
    if (scripts.size === 0) continue; // Common / Inherited : neutre
    if (common === null) {
      common = scripts;
      continue;
    }
    common = new Set([...common].filter((script) => scripts.has(script)));
    if (common.size === 0) return true;
  }

  return false;
}

/** Les écritures effectivement présentes dans un mot. Sert aux preuves affichées. */
export function scriptsIn(token: string): string[] {
  const found = new Set<string>();
  for (const character of token) {
    for (const script of scriptsOf(character)) found.add(script);
  }
  return [...found].sort();
}

/**
 * Squelette de confusabilité — UTS #39 §4.
 *
 *   skeleton(X) = NFD( map_confusables( NFD(X) ) )
 *
 * C'est la primitive la plus utile du sous-système : elle transforme la question floue « ce domaine
 * ressemble-t-il à PayPal ? » en une comparaison d'égalité exacte.
 */
/**
 * Mémoïsation des squelettes.
 *
 * `H2` compare chaque mot du message à chaque cible connue. Sans cache, le squelette d'une même
 * cible est recalculé des milliers de fois — c'est ce qui portait la règle à 1,8 s sur un corps de
 * 100 ko. Le cache est borné et vidé en bloc : une politique d'éviction fine coûterait plus cher
 * que ce qu'elle économiserait, et le cache ne survit pas à l'analyse d'un message ordinaire.
 */
const skeletonCache = new Map<string, string>();
const SKELETON_CACHE_MAX = 20_000;

export function skeleton(text: string): string {
  const cached = skeletonCache.get(text);
  if (cached !== undefined) return cached;

  const computed = computeSkeleton(text);
  if (skeletonCache.size >= SKELETON_CACHE_MAX) skeletonCache.clear();
  skeletonCache.set(text, computed);
  return computed;
}

function computeSkeleton(text: string): string {
  let mapped = text.normalize('NFD');

  // Les séquences d'abord : `rn` → `m` doit s'appliquer avant que `r` et `n` ne soient traités
  // séparément, faute de quoi la correspondance ne peut plus être vue.
  for (const [sequence, prototype] of CONFUSABLE_SEQUENCES) {
    if (mapped.includes(sequence)) mapped = mapped.split(sequence).join(prototype);
  }

  let result = '';
  for (const character of mapped) result += CONFUSABLES.get(character) ?? character;
  return result.normalize('NFD').toLowerCase();
}

/**
 * Deux chaînes différentes au même squelette : c'est la définition d'une usurpation (§H.1).
 *
 * La comparaison de différence est faite **sans tenir compte de la casse**. Le squelette abaisse la
 * casse, si bien qu'une comparaison brute jugeait `LinkedIn` et `linkedin` différents avec des
 * squelettes égaux — donc usurpés. Trois fixtures légitimes du corpus tombaient ainsi, ce qui
 * aurait fait de la règle la plus précise du catalogue sa principale source de faux positifs.
 */
export function isConfusableWith(a: string, b: string): boolean {
  return a.toLowerCase() !== b.toLowerCase() && skeleton(a) === skeleton(b);
}

/** Les caractères d'un mot qui ne sont pas leur propre prototype, avec leur substitut attendu. */
export function deceptiveCharactersIn(token: string): Array<{
  character: string;
  codePoint: string;
  expected: string;
  index: number;
}> {
  const found: Array<{ character: string; codePoint: string; expected: string; index: number }> = [];
  let index = 0;

  for (const character of token) {
    const prototype = CONFUSABLES.get(character);
    if (prototype !== undefined && prototype !== character) {
      found.push({
        character,
        codePoint: codePointOf(character),
        expected: prototype,
        index,
      });
    }
    index += character.length;
  }

  return found;
}

/** `U+0430`. Affiché tel quel dans les preuves : c'est ce qui rend la tromperie vérifiable. */
export function codePointOf(character: string): string {
  const code = character.codePointAt(0);
  return code === undefined ? '?' : `U+${code.toString(16).toUpperCase().padStart(4, '0')}`;
}

/**
 * Le caractère est-il déconseillé par Unicode dans un identifiant ?
 *
 * `IdentifierStatus.txt` n'énumère que les autorisés ; le statut « Restricted » est le complément.
 */
export function isRestrictedInIdentifiers(character: string): boolean {
  const code = character.codePointAt(0);
  if (code === undefined) return false;

  // Recherche dichotomique : les plages sont triées à la génération.
  let low = 0;
  let high = ALLOWED_IDENTIFIER_RANGES.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    const range = ALLOWED_IDENTIFIER_RANGES[middle];
    if (range === undefined) break;
    if (code < range[0]) high = middle - 1;
    else if (code > range[1]) low = middle + 1;
    else return false;
  }
  return true;
}

/**
 * Découpage en mots.
 *
 * `Intl.Segmenter` plutôt qu'un découpage sur les espaces : les écritures sans séparateur — chinois,
 * japonais, thaï — ne se découpent pas ainsi, et un découpage naïf y verrait un seul mot géant,
 * donc systématiquement multi-script.
 */
const segmenter = new Intl.Segmenter(undefined, { granularity: 'word' });

export function tokenize(text: string): string[] {
  const tokens: string[] = [];
  for (const segment of segmenter.segment(text)) {
    if (segment.isWordLike === true) tokens.push(segment.segment);
  }
  return tokens;
}
