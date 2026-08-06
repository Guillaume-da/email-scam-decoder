import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { makeFinding } from '../make-finding';

const DANGEROUS = new Set(['data', 'javascript', 'vbscript', 'file']);

/**
 * `C12` — un lien `data:` ou `javascript:`.
 *
 * Règle couperet. Un lien `data:` ne mène pas sur le réseau : il **contient** la page, encodée dans
 * l'adresse elle-même. C'est ainsi qu'un formulaire de collecte d'identifiants s'ouvre sans qu'aucun
 * domaine n'apparaisse nulle part — rien à vérifier, rien à signaler, rien à bloquer.
 * `javascript:` exécute du code directement dans le contexte de la page.
 *
 * Aucun message légitime n'a besoin de l'un ou l'autre. C'est ce qui justifie le couperet : la
 * combine n'a pas de version innocente, contrairement à presque toutes les autres du catalogue.
 */
export const c12DangerousScheme: Rule = {
  id: 'C12',
  category: 'c-links',
  weight: 60,
  defaultSeverity: 'critical',

  detect(email) {
    const findings: Finding[] = [];

    for (const link of email.links) {
      if (!DANGEROUS.has(link.scheme)) continue;

      findings.push(
        makeFinding({
          ruleId: 'C12',
          category: 'c-links',
          surface: 'link-domain',
          severity: 'critical',
          weight: 60,
          isCritical: true,
          evidence: [
            { label: 'Type de lien', value: `${link.scheme}:` },
            { label: 'Texte affiché', value: link.anchorText || '(aucun)' },
            { label: 'Début du contenu', value: truncate(link.href) },
            {
              label: 'Ce que cela implique',
              value:
                link.scheme === 'data'
                  ? 'la page est contenue dans le lien : aucun domaine à vérifier'
                  : 'le lien exécute du code au lieu d’ouvrir une page',
            },
          ],
        }),
      );
    }

    return findings;
  },
};

function truncate(href: string): string {
  return href.length <= 120 ? href : `${href.slice(0, 117)}…`;
}
