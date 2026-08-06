/**
 * Types du moteur de règles.
 *
 * Une règle est une fonction pure : aucun accès au DOM ni aux API Chrome (CLAUDE.md, principe 6).
 */

/**
 * Les huit surfaces d'analyse du §H.3 de l'addendum.
 *
 * Le champ n'est pas décoratif : la gravité d'une règle dépend de la surface sur laquelle elle
 * se déclenche. `H2` est couperet sur un domaine et ne l'est pas sur un sujet ; `H4` est couperet
 * sur un nom de pièce jointe, ce qui préserve la sévérité que l'ancienne règle `D2` portait.
 * Voir docs/adr/002-identifiants-categorie-h.md.
 */
export type Surface =
  | 'sender-domain'
  | 'display-name'
  | 'subject'
  | 'body'
  | 'anchor-text'
  | 'link-domain'
  | 'attachment-filename'
  | 'body-address';

export const SURFACES: readonly Surface[] = [
  'sender-domain',
  'display-name',
  'subject',
  'body',
  'anchor-text',
  'link-domain',
  'attachment-filename',
  'body-address',
] as const;

export type Severity = 'info' | 'low' | 'medium' | 'high' | 'critical';

/** Catégories du catalogue §6, plus la catégorie H de l'addendum. */
export type RuleCategory =
  | 'a-identity'
  | 'b-auth'
  | 'c-links'
  | 'd-attachments'
  | 'e-social'
  | 'f-evasion'
  | 'g-context'
  | 'h-charset';

/** Niveaux de risque agrégés. L'ordre porte la comparaison. */
export const RISK_LEVELS = ['aucun', 'prudence', 'suspect', 'danger'] as const;
export type RiskLevel = (typeof RISK_LEVELS)[number];

export function rankLevel(level: RiskLevel): number {
  return RISK_LEVELS.indexOf(level);
}

/**
 * Une preuve affichée à l'utilisateur : la valeur réelle extraite du message, jamais un résumé.
 * C'est le bloc « ce qui a été détecté » du panneau (§8).
 */
export type Evidence = {
  label: string;
  value: string;
};

export type Finding = {
  ruleId: string;
  category: RuleCategory;
  /** Surface sur laquelle le signal a été détecté. Module la gravité. */
  surface: Surface;
  severity: Severity;
  weight: number;
  evidence: Evidence[];
  /** 0 à 1. Pondère le poids lors de l'agrégation. */
  confidence: number;
  /** Force le niveau `danger` à elle seule. Dépend de la règle ET de la surface. */
  isCritical?: boolean;
};
