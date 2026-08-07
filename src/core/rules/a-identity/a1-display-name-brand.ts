import type { Rule } from '../../../types/rule';
import { brandsMentionedIn } from '../../knowledge/brands';
import { registrableDomainOf } from '../../knowledge/registrable-domain';
import { makeFinding } from '../make-finding';

/**
 * `A1` — le nom affiché cite une marque absente du domaine réel.
 *
 * La combine la plus économique qui soit : rien n'empêche d'écrire « PayPal Service Client » dans
 * le champ `De`. Le nom affiché est du texte libre, jamais vérifié, et c'est la seule chose que la
 * plupart des clients de messagerie montrent.
 *
 * Le piège symétrique, et la raison de la comparaison au domaine : une marque citée par son propre
 * domaine est parfaitement normale. « Banque Méridien » depuis `banque-meridien.fr` ne doit rien
 * déclencher, sans quoi toute correspondance légitime de marque serait signalée.
 */
export const a1DisplayNameBrand: Rule = {
  id: 'A1',
  category: 'a-identity',
  weight: 25,
  defaultSeverity: 'medium',

  detect(email) {
    const from = email.from;
    if (from === null || from.display === null) return [];

    const senderDomain = registrableDomainOf(from.domain);
    // Comparaison de domaine enregistrable des deux côtés : le catalogue cite parfois un hôte
    // complet, et comparer `finances.gouv.fr` à `dgfip.finances.gouv.fr` faisait passer le vrai
    // expéditeur pour un usurpateur.
    const impersonated = brandsMentionedIn(from.display).filter(
      (brand) => !brand.domains.some((domain) => registrableDomainOf(domain) === senderDomain),
    );
    if (impersonated.length === 0) return [];

    const brand = impersonated[0];
    if (brand === undefined) return [];

    return [
      makeFinding({
        ruleId: 'A1',
        category: 'a-identity',
        surface: 'display-name',
        severity: 'medium',
        weight: 25,
        evidence: [
          { label: 'Nom affiché', value: from.display },
          { label: 'Adresse réelle', value: from.address },
          { label: 'Marque citée', value: brand.name },
          { label: 'Domaines légitimes de la marque', value: brand.domains.join(', ') },
        ],
      }),
    ];
  },
};
