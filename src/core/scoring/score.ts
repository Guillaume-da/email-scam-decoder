import type { Finding, RiskLevel, RuleCategory } from '../../types/finding';
import type { RiskAssessment } from '../../types/rule';

/**
 * Agrégation des signaux en niveau de risque (§7).
 *
 * Trois mécanismes, dans cet ordre :
 *
 * 1. **Plafond par catégorie.** Dix signaux de liens ne doivent pas peser dix fois. Sans plafond,
 *    un message avec vingt liens de suivi dépasse n'importe quel seuil sans rien de suspect.
 * 2. **Somme pondérée**, chaque signal comptant pour `poids × confiance`.
 * 3. **Règles couperet.** `A2`, `A5`, `C12` et `B3` sur une marque forcent `danger` à elles seules :
 *    ce sont des combines sans équivalent légitime, et diluer leur poids dans une somme les
 *    rendrait invisibles sur un message par ailleurs banal.
 *
 * Les seuils viennent du §7. Ils seront recalibrés en phase 6 sur le corpus légitime, qui est le
 * critère bloquant : aucune fixture légitime ne doit dépasser `prudence`.
 */

export const THRESHOLDS: ReadonlyArray<{ level: RiskLevel; min: number }> = [
  { level: 'danger', min: 70 },
  { level: 'suspect', min: 40 },
  { level: 'prudence', min: 15 },
  { level: 'aucun', min: 0 },
];

/**
 * Plafonds par catégorie.
 *
 * `c-links` est le plus haut parce que ses signaux sont les plus indépendants : une adresse IP en
 * guise de domaine, un faux domaine avant l'arobase et un texte d'ancre mensonger décrivent trois
 * tromperies distinctes, pas trois fois la même. À l'inverse, `b-auth` est bas : SPF, DKIM et DMARC
 * échouent ensemble par construction, les compter séparément reviendrait à compter trois fois un
 * seul fait.
 */
export const CATEGORY_CAPS: Readonly<Record<RuleCategory, number>> = {
  'a-identity': 60,
  'b-auth': 40,
  'c-links': 75,
  'd-attachments': 60,
  'e-social': 30,
  'f-evasion': 25,
  'g-context': 20,
  'h-charset': 60,
};

export function levelFor(score: number): RiskLevel {
  for (const threshold of THRESHOLDS) {
    if (score >= threshold.min) return threshold.level;
  }
  return 'aucun';
}

export function scoreFindings(findings: Finding[]): RiskAssessment {
  const byCategory: Record<string, number> = {};

  for (const finding of findings) {
    const contribution = finding.weight * clamp(finding.confidence);
    byCategory[finding.category] = (byCategory[finding.category] ?? 0) + contribution;
  }

  for (const [category, total] of Object.entries(byCategory)) {
    const cap = CATEGORY_CAPS[category as RuleCategory] ?? Number.POSITIVE_INFINITY;
    byCategory[category] = Math.round(Math.min(total, cap));
  }

  const score = Object.values(byCategory).reduce((sum, value) => sum + value, 0);
  const hasCritical = findings.some((finding) => finding.isCritical === true);

  return {
    level: hasCritical ? 'danger' : levelFor(score),
    score,
    findings: [...findings].sort(byWeightDescending),
    hasCritical,
    byCategory,
  };
}

function clamp(confidence: number): number {
  if (!Number.isFinite(confidence)) return 1;
  return Math.min(1, Math.max(0, confidence));
}

/** Les signaux les plus lourds d'abord : c'est l'ordre d'affichage du panneau (§8). */
function byWeightDescending(a: Finding, b: Finding): number {
  if (a.isCritical !== b.isCritical) return a.isCritical === true ? -1 : 1;
  return b.weight * b.confidence - a.weight * a.confidence;
}
