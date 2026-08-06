import type { RuleCategory } from '../../types/finding';

/**
 * Registre des règles.
 *
 * Vide en phase 0 : les règles arrivent en phase 2 (catégories A, B, C) puis en phase 4
 * (D, E, F, G, H). Une règle = un fichier = une fonction pure.
 *
 * Les identifiants `C2`, `F2`, `F3` et `D2` du §6 n'entreront jamais ici : l'addendum catégorie H
 * les absorbe. Voir docs/adr/002-identifiants-categorie-h.md.
 */

export type RuleDescriptor = {
  id: string;
  category: RuleCategory;
};

export const RULES: readonly RuleDescriptor[] = [];

export const RULE_IDS: ReadonlySet<string> = new Set(RULES.map((rule) => rule.id));

/** Identifiants retirés au profit de la catégorie H. Toute réapparition est une régression. */
export const RETIRED_RULE_IDS: ReadonlySet<string> = new Set(['C2', 'F2', 'F3', 'D2']);
