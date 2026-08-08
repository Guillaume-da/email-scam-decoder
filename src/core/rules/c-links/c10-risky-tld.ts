import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { hasRiskyTld, tldOf } from '../../knowledge/risky-tlds';
import { effectiveTargetOf, isIpLiteral } from '../../knowledge/url';
import { makeFinding } from '../make-finding';

/**
 * `C10` — le domaine est déposé sous une extension où la fraude est surreprésentée.
 *
 * Ce que la campagne de courrier réel a montré (ADR 011) : `e6-too-good.eml` est authentifié sur son
 * propre domaine jetable et ne pointe que vers lui-même. Ses seuls signaux sont lexicaux — les mêmes
 * que ceux d'un vrai courrier d'assureur. **Aucune règle implémentée ne les séparait.** Ce qui les
 * distingue tient en une chaîne de trois caractères : `avis-fiscal-2291.top` contre
 * `assurances-vallon.fr`.
 *
 * Règle de confirmation, jamais de décision
 * -----------------------------------------
 * Le poids est faible et la sévérité informative, à dessein. Une extension bon marché n'est pas une
 * fraude : c'est un indice sur le coût que l'expéditeur a accepté de payer pour son nom, et ce
 * coût-là ne se lit qu'à côté d'autre chose. Seule, la règle ne fait pas franchir le seuil de
 * `prudence` ; accompagnée, elle fait basculer un message dont tous les autres signaux sont
 * lexicaux — le cas exact que l'ADR 011 avait laissé ouvert.
 *
 * Un signal par hôte, pas par surface
 * -----------------------------------
 * Le domaine de l'expéditeur et celui des liens sont le même dans la plupart des cas visés : le
 * fraudeur authentifie son message sur le domaine vers lequel il renvoie. Compter les deux
 * facturerait deux fois le fait d'avoir acheté un nom à bas prix.
 *
 * Les adresses IP nues sont ignorées : elles n'ont pas d'extension, et `C9` les décrit déjà.
 */
export const c10RiskyTld: Rule = {
  id: 'C10',
  category: 'c-links',
  weight: 10,
  defaultSeverity: 'info',

  detect(email) {
    const findings: Finding[] = [];
    const seen = new Set<string>();

    /** Le domaine annoncé d'abord : c'est celui que l'utilisateur croit lire. */
    const senderDomain = email.from?.domain ?? null;
    const candidates: Array<{ host: string; surface: 'sender-domain' | 'link-domain' }> =
      senderDomain === null ? [] : [{ host: senderDomain, surface: 'sender-domain' }];

    for (const link of email.links) {
      const host = effectiveTargetOf(link.href)?.host;
      if (host != null) candidates.push({ host, surface: 'link-domain' });
    }

    for (const { host, surface } of candidates) {
      const normalized = host.toLowerCase();
      if (seen.has(normalized) || isIpLiteral(normalized)) continue;
      if (!hasRiskyTld(normalized)) continue;
      seen.add(normalized);

      findings.push(
        makeFinding({
          ruleId: 'C10',
          category: 'c-links',
          surface,
          severity: 'info',
          weight: 10,
          evidence: [
            { label: 'Domaine', value: host },
            { label: 'Extension', value: `.${tldOf(normalized)}` },
            {
              label: 'Ce que cela indique',
              value: 'extension à bas coût, très employée pour des domaines jetables',
            },
          ],
        }),
      );
    }

    return findings;
  },
};
