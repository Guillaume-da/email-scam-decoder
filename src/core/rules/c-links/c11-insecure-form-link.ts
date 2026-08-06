import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { makeFinding } from '../make-finding';

/** Chemins qui annoncent une saisie d'identifiants. */
const CREDENTIAL_PATH =
  /\/(?:login|signin|sign-in|logon|auth|authenticate|connexion|identification|compte|account|verify|verification|secure|password|motdepasse|mot-de-passe)\b/i;

/**
 * `C11` — un lien non chiffré vers une page de saisie.
 *
 * En `http://`, tout ce qui est tapé circule en clair : identifiants compris, lisibles par
 * n'importe quel intermédiaire du réseau. Plus aucun service sérieux ne propose d'authentification
 * sans chiffrement, et les navigateurs le signalent depuis des années.
 *
 * La règle exige un **chemin qui annonce une saisie** : un simple lien `http://` vers une page
 * d'information n'est qu'une négligence, fréquente sur de vieux sites. C'est la combinaison
 * « non chiffré » et « page de connexion » qui fait le signal.
 */
export const c11InsecureFormLink: Rule = {
  id: 'C11',
  category: 'c-links',
  weight: 15,
  defaultSeverity: 'medium',

  detect(email) {
    const findings: Finding[] = [];
    const hasForm = email.bodyHtml !== null && /<form\b/i.test(email.bodyHtml);

    for (const link of email.links) {
      if (link.scheme !== 'http') continue;
      if (!CREDENTIAL_PATH.test(link.href) && !hasForm) continue;

      findings.push(
        makeFinding({
          ruleId: 'C11',
          category: 'c-links',
          surface: 'link-domain',
          severity: 'medium',
          weight: 15,
          evidence: [
            { label: 'Lien non chiffré', value: link.href },
            {
              label: 'Ce que cela implique',
              value: 'ce que vous saisirez circulera en clair sur le réseau',
            },
          ],
        }),
      );
    }

    return findings;
  },
};
