import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { brandByDomain, sameBrand } from '../../knowledge/brands';
import { sameInstitution } from '../../knowledge/institutions';
import { registrableDomainOf } from '../../knowledge/registrable-domain';
import { isEspDomain, isFreeHosting } from '../../knowledge/senders';
import { effectiveTargetOf } from '../../knowledge/url';
import { makeFinding } from '../make-finding';

/** Trois domaines étrangers suffisent à faire le point ; au-delà on inonde le panneau. */
const MAX_FINDINGS = 3;

/**
 * `C5` — le lien mène chez quelqu'un d'autre que l'expéditeur.
 *
 * Signal contextuel : il ne dit pas qu'un lien est malveillant, il dit qu'il quitte le périmètre
 * annoncé. C'est ce qui donne du poids aux autres règles de la catégorie.
 *
 * Deux précautions, sans lesquelles la règle est inutilisable :
 *
 * - **comparaison sur le domaine enregistrable**, jamais sur l'hôte complet. Un lien vers
 *   `www.exemple.fr` dans un message envoyé depuis `exemple.fr` n'est pas un lien étranger, et
 *   compter le `www.` comme une divergence déclencherait la règle sur presque tout le courrier
 *   légitime ;
 * - **suivi de la destination réelle**. Le click-tracking d'un ESP et une redirection ouverte ont
 *   la même forme, `?url=https%3A%2F%2F…`. Ce qui les sépare est la destination encodée : chez
 *   l'ESP elle appartient à l'expéditeur, chez l'attaquant elle mène ailleurs. Comparer l'URL
 *   visible signalerait toute newsletter et manquerait toute redirection.
 */
export const c5UnrelatedLinkDomain: Rule = {
  id: 'C5',
  category: 'c-links',
  weight: 25,
  defaultSeverity: 'medium',

  detect(email) {
    const from = email.from;
    if (from === null) return [];

    const senderDomain = registrableDomainOf(from.domain);
    const findings: Finding[] = [];
    const seen = new Set<string>();

    for (const link of email.links) {
      if (link.scheme !== 'http' && link.scheme !== 'https') continue;

      const target = effectiveTargetOf(link.href);
      const domain = target?.registrable;
      if (target === null || domain === null || domain === undefined || domain.length === 0) {
        continue;
      }
      if (domain === senderDomain || seen.has(domain)) continue;

      // Un domaine de routage d'ESP n'est pas une destination : c'est un intermédiaire de suivi.
      if (isEspDomain(domain)) continue;

      // Deux domaines officiels du même organisme ne sont pas étrangers l'un à l'autre :
      // `dgfip.finances.gouv.fr` renvoie vers `impots.gouv.fr` à chaque avis d'imposition.
      if (sameBrand(senderDomain, domain)) continue;

      // Le catalogue ne listera jamais tous les services de l'État. Un suffixe à enregistrement
      // restreint le fait à sa place : deux domaines sous `gouv.fr` relèvent de la même
      // institution, et aucun attaquant n'y obtient de domaine. Voir `knowledge/institutions.ts`.
      if (sameInstitution(from.domain, domain)) continue;

      /**
       * Un domaine du catalogue n'est pas une destination inquiétante.
       *
       * `C5` cherche un lien qui quitte le périmètre annoncé pour un site que l'expéditeur
       * contrôle. Le vrai `linkedin.com` n'est contrôlé par aucun attaquant : une lettre qui pointe
       * vers sa propre page LinkedIn n'a rien de suspect, et c'est ce que fait la moitié du courrier
       * commercial. Les imitations, elles, restent traitées — par `C1`, `C3` et `H2`, qui portent
       * précisément sur les domaines qui *ressemblent* à ceux du catalogue sans en être.
       */
      if (brandByDomain(domain) !== null) continue;

      // Un hébergeur gratuit est déjà décrit par `C13`, avec sa propre explication. Le compter ici
      // en plus reviendrait à facturer deux fois le même fait, comme le §7 le reproche aux
      // signaux d'authentification.
      if (target.host !== null && isFreeHosting(target.host)) continue;

      seen.add(domain);
      if (findings.length >= MAX_FINDINGS) break;

      findings.push(
        makeFinding({
          ruleId: 'C5',
          category: 'c-links',
          surface: 'link-domain',
          severity: 'medium',
          weight: 25,
          evidence: [
            { label: 'Expéditeur', value: from.address },
            { label: 'Destination du lien', value: domain },
            { label: 'Lien complet', value: link.href },
          ],
        }),
      );
    }

    return findings;
  },
};
