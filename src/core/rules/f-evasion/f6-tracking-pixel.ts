import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { registrableDomainOf } from '../../knowledge/registrable-domain';
import { makeFinding } from '../make-finding';

/**
 * `F6` — pixel espion.
 *
 * Une image de 1×1 pixel, invisible, dont le seul rôle est d'avertir l'expéditeur que le message a
 * été ouvert — avec l'heure, l'adresse IP et souvent le client de messagerie.
 *
 * **Niveau `info` uniquement, et le §6 y insiste : ce n'est pas une fraude.** La quasi-totalité des
 * newsletters commerciales en contiennent. Le signaler relève de la transparence, pas de l'alerte.
 */
export const f6TrackingPixel: Rule = {
  id: 'F6',
  category: 'f-evasion',
  weight: 3,
  defaultSeverity: 'info',

  detect(email) {
    const findings: Finding[] = [];
    const seen = new Set<string>();

    for (const image of email.images) {
      /**
       * Dimension inconnue ne veut pas dire dimension nulle.
       *
       * `(image.width ?? 0) <= 1` faisait passer pour un pixel espion toute image dont la taille
       * est fixée en CSS — `style="width:100%"` avec `height="auto"`, c'est-à-dire la façon
       * normale d'écrire une bannière responsive. Le logo d'en-tête de la DGFiP, 600 pixels de
       * large, était présenté à l'utilisateur comme une balise de surveillance.
       *
       * Un vrai pixel espion déclare ses deux dimensions : il doit occuper 1×1 quel que soit le
       * client de messagerie, donc il ne peut pas s'en remettre à une feuille de style que la
       * moitié des clients n'appliquent pas.
       */
      const tiny =
        image.width !== null && image.height !== null && image.width <= 1 && image.height <= 1;
      const byPath = /\/(?:open|track|beacon|pixel|wf\/open)\b/i.test(image.src);
      if ((!tiny && !byPath) || image.isInline) continue;

      const domain = image.domain === null ? '—' : registrableDomainOf(image.domain);
      if (seen.has(domain)) continue;
      seen.add(domain);

      findings.push(
        makeFinding({
          ruleId: 'F6',
          category: 'f-evasion',
          surface: 'body',
          severity: 'info',
          weight: 3,
          evidence: [
            { label: 'Domaine averti à l’ouverture', value: domain },
            { label: 'Image', value: image.src.length > 100 ? `${image.src.slice(0, 97)}…` : image.src },
            {
              label: 'Ce que cela révèle',
              value: 'la date d’ouverture du message, votre adresse IP et votre logiciel de messagerie',
            },
          ],
        }),
      );
    }

    return findings;
  },
};
