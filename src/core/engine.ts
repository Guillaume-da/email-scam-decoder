import type { Finding } from '../types/finding';
import type { ParsedEmail } from '../types/parsed-email';
import type { AnalysisContext, RiskAssessment } from '../types/rule';
import type { AnalysisLimits } from './limits';
import { NO_LIMITS, limitsFor, withinLimits } from './limits';
import { RULES } from './rules/registry';
import { scoreFindings } from './scoring/score';

/**
 * Applique le registre à un message et agrège le résultat.
 *
 * Chaque règle est isolée : une exception dans l'une ne doit pas priver l'utilisateur des autres.
 * L'échec est nommé et compté, jamais transformé en silence — un message analysé à moitié qui
 * afficherait « aucun signal détecté » violerait le §2.2.
 */
export type AnalysisOutcome = RiskAssessment & {
  /** Règles ayant levé une exception. Vide en fonctionnement normal. */
  failedRules: Array<{ ruleId: string; message: string }>;
  analysisMs: number;
  /**
   * L'expéditeur est exclu : le message n'a **pas** été analysé.
   *
   * Distinct d'un score nul, et l'interface doit le dire autrement. « Aucun signal détecté » sur un
   * message qu'on a refusé de lire serait exactement l'affirmation que le §2.2 interdit.
   */
  excluded: boolean;
  /** Ce que l'analyse n'a pas lu, quand le message dépasse le budget de temps (§9). */
  limits: AnalysisLimits;
};

export function analyzeEmail(email: ParsedEmail, context: AnalysisContext): AnalysisOutcome {
  const startedAt = performance.now();
  const findings: Finding[] = [];
  const failedRules: Array<{ ruleId: string; message: string }> = [];

  const excluded = isExcluded(email, context);

  // Les règles voient un message borné, jamais tronqué en silence : ce qui a été laissé de côté
  // est remonté dans `limits` et affiché dans les détails techniques (§2.2, voir core/limits.ts).
  const bounded = withinLimits(email);
  const limits = excluded ? NO_LIMITS : limitsFor(email);

  for (const rule of RULES) {
    if (excluded) break;
    try {
      findings.push(...rule.detect(bounded, context));
    } catch (cause) {
      failedRules.push({
        ruleId: rule.id,
        message: cause instanceof Error ? cause.message : String(cause),
      });
    }
  }

  return {
    ...scoreFindings(findings),
    failedRules,
    analysisMs: Math.round(performance.now() - startedAt),
    excluded,
    limits,
  };
}

/**
 * L'utilisateur a marqué cet expéditeur comme légitime (§7).
 *
 * L'exclusion arrête l'analyse au lieu de filtrer les signaux après coup : c'est plus honnête —
 * on ne prétend pas avoir analysé — et c'est plus rapide.
 */
function isExcluded(email: ParsedEmail, context: AnalysisContext): boolean {
  const from = email.from;
  if (from === null) return false;

  // Comparaison en minuscules : `Contact@Exemple.fr` et `contact@exemple.fr` sont le même
  // expéditeur, et une exclusion qui dépendrait de la casse serait ingérable pour l'utilisateur.
  const address = from.address.toLowerCase();
  const domain = from.domain.toLowerCase();

  return (
    context.excludedAddresses.some((entry) => entry.toLowerCase() === address) ||
    context.excludedDomains.some((entry) => entry.toLowerCase() === domain)
  );
}
