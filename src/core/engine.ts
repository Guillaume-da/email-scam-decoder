import type { Finding } from '../types/finding';
import type { ParsedEmail } from '../types/parsed-email';
import type { AnalysisContext, RiskAssessment } from '../types/rule';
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
};

export function analyzeEmail(email: ParsedEmail, context: AnalysisContext): AnalysisOutcome {
  const startedAt = performance.now();
  const findings: Finding[] = [];
  const failedRules: Array<{ ruleId: string; message: string }> = [];

  const excluded = isExcluded(email, context);

  for (const rule of RULES) {
    if (excluded) break;
    try {
      findings.push(...rule.detect(email, context));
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
  return (
    context.excludedAddresses.includes(from.address) || context.excludedDomains.includes(from.domain)
  );
}
