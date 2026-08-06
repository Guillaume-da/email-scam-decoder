import type { Evidence, Finding, RuleCategory, Severity, Surface } from '../../types/finding';

/**
 * Fabrique de `Finding`.
 *
 * Existe pour une raison précise : rendre l'oubli des preuves impossible. Le §8 impose d'afficher
 * les valeurs réelles extraites du message, côte à côte — c'est ce qui distingue « signal détecté »
 * d'une explication. Un `Finding` sans `evidence` ne peut rien montrer à l'utilisateur.
 */
export function makeFinding(input: {
  ruleId: string;
  category: RuleCategory;
  surface: Surface;
  severity: Severity;
  weight: number;
  evidence: Evidence[];
  confidence?: number;
  isCritical?: boolean;
}): Finding {
  if (input.evidence.length === 0) {
    throw new Error(`${input.ruleId} : un signal doit porter au moins une preuve affichable.`);
  }

  return {
    ruleId: input.ruleId,
    category: input.category,
    surface: input.surface,
    severity: input.severity,
    weight: input.weight,
    evidence: input.evidence,
    confidence: input.confidence ?? 1,
    ...(input.isCritical === true ? { isCritical: true } : {}),
  };
}
