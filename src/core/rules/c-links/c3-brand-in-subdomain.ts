import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { BRAND_DOMAINS, brandByDomain } from '../../knowledge/brands';
import { splitDomain } from '../../knowledge/registrable-domain';
import { effectiveTargetOf } from '../../knowledge/url';
import { makeFinding } from '../make-finding';

/**
 * `C3` — une marque placée en sous-domaine ou dans le chemin.
 *
 * `https://impots.gouv.fr.espace-remboursement.top/acces` : l'œil lit de gauche à droite, s'arrête
 * sur `impots.gouv.fr` et conclut. Le domaine réellement enregistré est `espace-remboursement.top`,
 * tout ce qui précède n'est qu'un sous-domaine que l'attaquant a choisi librement.
 *
 * C'est la règle qui justifie à elle seule la liste des suffixes publics : sans elle, impossible de
 * distinguer le domaine enregistré du décor placé devant.
 */
export const c3BrandInSubdomain: Rule = {
  id: 'C3',
  category: 'c-links',
  weight: 45,
  defaultSeverity: 'high',

  detect(email) {
    const findings: Finding[] = [];
    const seen = new Set<string>();

    for (const link of email.links) {
      const target = effectiveTargetOf(link.href);
      if (target?.host == null || target.registrable === null) continue;
      // Le domaine appartient réellement à la marque : rien à signaler.
      if (brandByDomain(target.registrable) !== null) continue;
      if (seen.has(target.host)) continue;

      const parts = splitDomain(target.host);
      const decoy = BRAND_DOMAINS.find(
        (brandDomain) =>
          parts !== null &&
          (parts.subdomain === brandDomain ||
            parts.subdomain.endsWith(`.${brandDomain}`) ||
            target.path.toLowerCase().includes(brandDomain)),
      );
      if (decoy === undefined) continue;
      seen.add(target.host);

      findings.push(
        makeFinding({
          ruleId: 'C3',
          category: 'c-links',
          surface: 'link-domain',
          severity: 'high',
          weight: 45,
          evidence: [
            { label: 'Ce que le lien affiche', value: target.host },
            { label: 'Domaine réellement enregistré', value: target.registrable },
            { label: 'Marque utilisée comme décor', value: decoy },
            { label: 'Lien complet', value: link.href },
          ],
        }),
      );
    }

    return findings;
  },
};
