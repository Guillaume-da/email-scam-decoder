import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { BRANDS, brandByDomain } from '../../knowledge/brands';
import { isLookalike } from '../../knowledge/edit-distance';
import { registrableDomainOf } from '../../knowledge/registrable-domain';
import { isEspDomain } from '../../knowledge/senders';
import { effectiveTargetOf } from '../../knowledge/url';
import { makeFinding } from '../make-finding';

/**
 * `C1` — un domaine qui ressemble à celui d'une marque, sans lui appartenir.
 *
 * Deux formes, qui trompent l'œil différemment :
 *
 * - la **faute de frappe** : `paypa1.com`, `arnazon.fr`, `micros0ft.com`. Détectée par distance
 *   d'édition, avec un seuil proportionnel à la longueur (voir `edit-distance.ts`) ;
 * - le **domaine composé** : `paypal-secure-verify.icu`. La marque est là, en toutes lettres, mais
 *   le domaine réellement enregistré appartient à l'attaquant. La distance d'édition ne le voit
 *   pas — les chaînes n'ont rien à voir — d'où la recherche du nom de marque comme mot du label.
 *
 * `H2`, à la phase 4, couvrira la troisième forme : le sosie par homoglyphes, où les chaînes
 * diffèrent par des caractères invisibles à l'œil. Le §6 confiait ce cas à `C1` par distance
 * d'édition, ce qui ne marche pas — un `а` cyrillique est à distance 1 d'un `a` latin pour tout
 * domaine, marque ou non.
 */
export const c1LookalikeDomain: Rule = {
  id: 'C1',
  category: 'c-links',
  weight: 25,
  defaultSeverity: 'medium',

  detect(email) {
    const findings: Finding[] = [];
    const seen = new Set<string>();

    for (const link of email.links) {
      const target = effectiveTargetOf(link.href);
      const domain = target?.registrable;
      if (domain === null || domain === undefined || seen.has(domain)) continue;
      if (brandByDomain(domain) !== null || isEspDomain(domain)) continue;

      const match = findImpersonatedBrand(domain);
      if (match === null) continue;
      seen.add(domain);

      findings.push(
        makeFinding({
          ruleId: 'C1',
          category: 'c-links',
          surface: 'link-domain',
          severity: 'medium',
          weight: 25,
          evidence: [
            { label: 'Domaine du lien', value: domain },
            { label: 'Domaine légitime de la marque', value: match.legitimate },
            { label: 'Marque imitée', value: match.brand },
            { label: 'Lien complet', value: link.href },
          ],
        }),
      );
    }

    return findings;
  },
};

function findImpersonatedBrand(
  domain: string,
): { brand: string; legitimate: string } | null {
  const label = labelOf(domain);
  const words = label.split(/[^a-z0-9]+/).filter((word) => word.length > 0);

  for (const brand of BRANDS) {
    for (const legitimate of brand.domains) {
      if (registrableDomainOf(domain) === legitimate) return null;

      if (isLookalike(domain, legitimate) || isLookalike(label, labelOf(legitimate))) {
        return { brand: brand.name, legitimate };
      }
      // Marque présente comme mot entier du label : `paypal-secure-verify`.
      if (words.length > 1 && words.includes(labelOf(legitimate))) {
        return { brand: brand.name, legitimate };
      }
    }
  }
  return null;
}

/** `paypal.com` → `paypal`. La comparaison porte sur le nom, pas sur le suffixe. */
function labelOf(domain: string): string {
  return (domain.split('.')[0] ?? domain).toLowerCase();
}
