import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { registrableDomainOf } from '../../knowledge/registrable-domain';
import { embeddedUrlsOf, parseHref } from '../../knowledge/url';
import { makeFinding } from '../make-finding';

/**
 * `C7` — une URL en contient une autre.
 *
 * Deux usages partagent exactement cette forme : le suivi de clics d'un ESP, et la redirection
 * ouverte dont un attaquant se sert pour emprunter la réputation d'un domaine de confiance. La
 * forme ne les sépare pas — seule la destination le fait, et c'est `C5` qui la juge.
 *
 * `C7` se contente donc de **rendre visible ce qui était encodé**, à poids faible. Sa valeur est
 * pédagogique : montrer à l'utilisateur que l'adresse qu'il croyait lire en contenait une autre.
 * Vérifié sur le corpus, ce signal apparaît tel quel sur une newsletter parfaitement légitime.
 */
export const c7OpenRedirect: Rule = {
  id: 'C7',
  category: 'c-links',
  weight: 15,
  defaultSeverity: 'low',

  detect(email) {
    const findings: Finding[] = [];
    const seen = new Set<string>();

    for (const link of email.links) {
      const embedded = embeddedUrlsOf(link.href)[0];
      if (embedded === undefined) continue;

      const visibleHost = parseHref(link.href)?.host;
      const hiddenHost = parseHref(embedded)?.host;
      if (hiddenHost == null) continue;

      /**
       * Un routeur qui renvoie chez lui n'encode rien : il compte les clics.
       *
       * `58.email.stripe.com/CL0/https:%2F%2Fpay.stripe.com%2F…` a bien une URL dans une autre,
       * mais les deux sont sous `stripe.com`. Il n'y a pas de domaine rassurant en façade et de
       * destination cachée derrière : c'est le même opérateur des deux côtés, et l'annoncer
       * apprend une méfiance sans objet. La règle ne parle que lorsque les deux domaines
       * enregistrables diffèrent — c'est précisément ce que la combine exige.
       */
      if (registrableDomainOf(visibleHost ?? '') === registrableDomainOf(hiddenHost)) continue;

      /**
       * Un routeur, un signal — pas un par lien.
       *
       * Une lettre qui trace ses liens les trace tous : signaler chaque lien facturait dix fois le
       * même fait et poussait une newsletter ordinaire en `suspect`. C'est exactement le
       * double comptage que le §7 reproche aux signaux d'authentification. La règle regroupe donc
       * par domaine redirecteur, et le premier lien sert d'exemple.
       */
      const redirector = registrableDomainOf(visibleHost ?? '');
      if (seen.has(redirector)) continue;
      seen.add(redirector);

      findings.push(
        makeFinding({
          ruleId: 'C7',
          category: 'c-links',
          surface: 'link-domain',
          severity: 'low',
          weight: 15,
          evidence: [
            { label: 'Domaine visible dans l’adresse', value: visibleHost ?? '—' },
            { label: 'Domaine réellement encodé dedans', value: registrableDomainOf(hiddenHost) },
            { label: 'Adresse encodée', value: embedded },
          ],
        }),
      );
    }

    return findings;
  },
};
