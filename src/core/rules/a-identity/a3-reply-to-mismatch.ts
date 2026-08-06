import type { Rule } from '../../../types/rule';
import { registrableDomainOf } from '../../knowledge/registrable-domain';
import { isEspDomain } from '../../knowledge/senders';
import { makeFinding } from '../make-finding';

/**
 * `A3` — votre réponse partira ailleurs que chez l'expéditeur affiché.
 *
 * L'attaquant falsifie le champ `De` pour paraître légitime, mais place une autre adresse en
 * `Répondre à`. La victime croit répondre à l'organisme, sa réponse arrive chez l'attaquant, et la
 * conversation commence.
 *
 * Comparaison sur le **domaine enregistrable** : un service client légitime répond souvent depuis
 * un sous-domaine (`support.exemple.fr` pour un envoi depuis `exemple.fr`), et signaler ce cas
 * remplirait la bannière de bruit. Les routeurs connus sont écartés pour la même raison.
 */
export const a3ReplyToMismatch: Rule = {
  id: 'A3',
  category: 'a-identity',
  weight: 20,
  defaultSeverity: 'medium',

  detect(email) {
    const from = email.from;
    if (from === null || email.replyTo.length === 0) return [];

    const senderDomain = registrableDomainOf(from.domain);

    return email.replyTo
      .filter((replyTo) => {
        const domain = registrableDomainOf(replyTo.domain);
        return domain !== senderDomain && !isEspDomain(domain);
      })
      .map((replyTo) =>
        makeFinding({
          ruleId: 'A3',
          category: 'a-identity',
          surface: 'sender-domain',
          severity: 'medium',
          weight: 20,
          evidence: [
            { label: 'Expéditeur affiché', value: from.address },
            { label: 'Adresse qui recevra votre réponse', value: replyTo.address },
          ],
        }),
      );
  },
};
