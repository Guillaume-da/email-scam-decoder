import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { registrableDomainOf } from '../../knowledge/registrable-domain';
import { isEspDomain } from '../../knowledge/senders';
import { effectiveTargetOf, parseHref } from '../../knowledge/url';
import { makeFinding } from '../make-finding';

/**
 * Le texte d'ancre annonce-t-il une destination ? URL complète ou domaine nu.
 *
 * Accepte les lettres non latines : un domaine affiché en cyrillique ou en grec reste une promesse
 * de destination, et c'est même le cas que la catégorie H exploitera.
 */
const LOOKS_LIKE_URL = /^(?:https?:\/\/)?(?:[\p{L}\p{N}-]+\.)+\p{L}{2,}(?:[/?#]|$)/u;

/**
 * `C4` — le texte du lien annonce une destination, le lien mène ailleurs.
 *
 * Le HTML permet d'écrire n'importe quoi entre les balises d'un lien. Afficher
 * `www.banque-meridien.fr/espace-client` tout en pointant vers `espace-meridien-verif.icu` ne
 * demande aucune compétence, et le survol — le seul contrôle possible — est impraticable sur
 * téléphone.
 *
 * **La règle exige que le texte ressemble à une adresse.** Un lien dont l'ancre est « Voir mon
 * compte » ne promet aucune destination : il ne ment pas, il n'annonce rien. Sans cette condition,
 * `C4` se déclencherait sur toute newsletter, où chaque bouton porte un libellé et pointe vers un
 * domaine de suivi.
 */
export const c4AnchorHrefMismatch: Rule = {
  id: 'C4',
  category: 'c-links',
  weight: 45,
  defaultSeverity: 'high',

  detect(email) {
    const findings: Finding[] = [];
    const from = email.from;
    const senderDomain = from === null ? null : registrableDomainOf(from.domain);

    for (const link of email.links) {
      if (link.source !== 'html') continue;

      const announced = link.anchorText.trim();
      if (!LOOKS_LIKE_URL.test(announced)) continue;

      const announcedHost = hostFromAnnouncement(announced);
      if (announcedHost === null || link.hrefDomain === null) continue;

      /**
       * Comparer la destination **effective**, pas l'hôte visible.
       *
       * Un bouton de newsletter dont l'ancre affiche `www.boutique-lumen.fr` et dont le `href`
       * passe par `sendgrid.net/?url=https%3A%2F%2Fboutique-lumen.fr` ne ment pas : il annonce
       * exactement où il mène. Comparer l'hôte visible y voyait une divergence, et comparer la
       * destination encodée fait au passage gagner le cas inverse — le routeur qui annonce une
       * marque et encode le domaine de l'attaquant.
       */
      const target = effectiveTargetOf(link.href);
      const targetDomain = target?.registrable ?? registrableDomainOf(link.hrefDomain);
      if (registrableDomainOf(announcedHost) === targetDomain) continue;

      /**
       * Un routeur opaque ne dit pas où il mène — et la règle non plus.
       *
       * `t.communication.malakoffhumanis.com/r/?id=c8v8ya532,50jzm617,13776n14` est le compteur de
       * clics de l'expéditeur : la destination est derrière un identifiant, pas derrière une URL
       * encodée que l'on saurait lire. Sur la mention légale obligatoire d'un assureur — l'ancre
       * `www.orias.fr` du registre des intermédiaires en assurance — la règle affirmait « le lien
       * mène ailleurs » alors qu'elle ignore où il mène. Elle se tait donc quand le lien aboutit
       * au domaine de l'expéditeur lui-même ou à un prestataire d'envoi connu : dans les deux cas
       * c'est un routeur choisi par l'expéditeur, pas une destination.
       *
       * Ce que cela coûte, dit franchement : un attaquant qui héberge son propre redirecteur sur
       * son propre domaine authentifié, sous une ancre affichant une marque, passe désormais sous
       * `C4`. Il reste traité par `C1`, `C3` et `A1`, qui portent sur l'imitation de marque
       * elle-même. Un faux positif sur la mention légale de tout assureur français coûte plus
       * cher (CLAUDE.md, principe 5).
       */
      if (targetDomain === senderDomain || isEspDomain(targetDomain)) continue;

      findings.push(
        makeFinding({
          ruleId: 'C4',
          category: 'c-links',
          surface: 'anchor-text',
          severity: 'high',
          weight: 45,
          evidence: [
            { label: 'Ce que le lien affiche', value: announced },
            { label: 'Où il mène réellement', value: target?.href ?? link.href },
          ],
        }),
      );
    }

    return findings;
  },
};

function hostFromAnnouncement(text: string): string | null {
  const withScheme = /^https?:\/\//i.test(text) ? text : `https://${text}`;
  return parseHref(withScheme)?.host ?? null;
}
