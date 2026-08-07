/**
 * Exclusions utilisateur — « Ce message est légitime » (§7).
 *
 * Le §7 en fait une fonctionnalité de l'anti-faux-positifs, pas un réglage secondaire : un faux
 * positif coûte plus cher qu'un faux négatif, et sans moyen de le corriger soi-même l'extension
 * finit désinstallée à la première newsletter mal classée.
 *
 * Trois choix, tous liés au §2.3 — l'extension informe, elle n'agit pas :
 *
 * 1. **L'exclusion arrête l'analyse**, elle ne filtre pas les signaux après coup. Prétendre avoir
 *    analysé un message qu'on a décidé d'ignorer serait un mensonge par omission.
 * 2. **Elle est toujours réversible**, et la page d'options la montre en clair avec sa date.
 * 3. **Elle ne s'applique jamais toute seule** : rien n'exclut automatiquement un expéditeur, même
 *    connu. Seul un geste explicite crée une exclusion.
 *
 * Logique pure : ce fichier ne touche ni au DOM ni aux API Chrome, et se teste avec des tableaux.
 */

export type ExclusionKind = 'address' | 'domain';

export type Exclusion = {
  kind: ExclusionKind;
  /** Normalisée : minuscules, sans espaces, sans chevrons. */
  value: string;
  /** Date ISO courte, affichée dans les options pour que l'utilisateur se souvienne du geste. */
  addedAt: string;
};

/** Le maximum est large : il borne le stockage sans jamais gêner un usage réel. */
export const MAX_EXCLUSIONS = 500;

/**
 * Ramène une saisie à sa forme comparable.
 *
 * Les adresses arrivent parfois entourées de chevrons — c'est la forme des en-têtes — et la casse
 * n'a aucune valeur discriminante dans un nom de domaine. Comparer sans normaliser laisserait
 * `Contact@Exemple.fr` échapper à l'exclusion posée sur `contact@exemple.fr`.
 */
export function normalizeExclusionValue(value: string): string {
  return value.trim().replace(/^<|>$/g, '').toLowerCase();
}

export function isValidExclusion(kind: ExclusionKind, value: string): boolean {
  const normalized = normalizeExclusionValue(value);
  if (normalized.length === 0) return false;
  return kind === 'address' ? /^[^@\s]+@[^@\s.]+\.[^@\s]+$/.test(normalized) : /^[^@\s.]+\.[^@\s]+$/.test(normalized);
}

/**
 * Ajoute une exclusion, sans doublon.
 *
 * Rend la liste inchangée si l'entrée existe déjà ou si elle est invalide — l'appelant n'a pas à
 * distinguer les deux cas, il n'y a rien à faire dans l'un comme dans l'autre.
 */
export function addExclusion(
  exclusions: readonly Exclusion[],
  kind: ExclusionKind,
  value: string,
  addedAt: string,
): Exclusion[] {
  if (!isValidExclusion(kind, value)) return [...exclusions];

  const normalized = normalizeExclusionValue(value);
  if (exclusions.some((entry) => entry.kind === kind && entry.value === normalized)) {
    return [...exclusions];
  }

  return [...exclusions, { kind, value: normalized, addedAt }].slice(-MAX_EXCLUSIONS);
}

export function removeExclusion(
  exclusions: readonly Exclusion[],
  kind: ExclusionKind,
  value: string,
): Exclusion[] {
  const normalized = normalizeExclusionValue(value);
  return exclusions.filter((entry) => !(entry.kind === kind && entry.value === normalized));
}

/** Les deux listes que `AnalysisContext` attend, dérivées d'une seule source. */
export function splitExclusions(exclusions: readonly Exclusion[]): {
  addresses: string[];
  domains: string[];
} {
  return {
    addresses: exclusions.filter((entry) => entry.kind === 'address').map((entry) => entry.value),
    domains: exclusions.filter((entry) => entry.kind === 'domain').map((entry) => entry.value),
  };
}
