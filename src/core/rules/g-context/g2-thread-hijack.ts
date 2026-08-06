import type { Rule } from '../../../types/rule';
import { makeFinding } from '../make-finding';

/** Préfixes de réponse et de transfert, français et anglais. */
const REPLY_PREFIX = /^\s*(?:re|ré|tr|fw|fwd|rép)\s*(?:\[\d+\])?\s*:/i;

/**
 * `G2` — le sujet annonce une réponse à une conversation qui n'existe pas.
 *
 * Un message réellement inséré dans un fil porte `In-Reply-To` et `References` : ce sont eux qui
 * permettent au client de le rattacher. Un attaquant qui écrit simplement « Re: » dans le sujet
 * obtient l'apparence d'une conversation en cours sans en avoir aucun élément.
 *
 * L'effet recherché est puissant : un message qui semble poursuivre un échange déjà engagé n'est
 * pas lu avec la méfiance réservée à un premier contact.
 */
export const g2ThreadHijack: Rule = {
  id: 'G2',
  category: 'g-context',
  weight: 32,
  defaultSeverity: 'medium',

  detect(email) {
    if (!REPLY_PREFIX.test(email.subject)) return [];
    if (email.inReplyTo !== null || email.references.length > 0) return [];

    return [
      makeFinding({
        ruleId: 'G2',
        category: 'g-context',
        surface: 'subject',
        severity: 'medium',
        weight: 32,
        evidence: [
          { label: 'Sujet', value: email.subject },
          { label: 'Message auquel il répond', value: 'aucun — les en-têtes de fil sont absents' },
          {
            label: 'Ce que cela implique',
            value: 'le message se présente comme la suite d’un échange qui n’a jamais eu lieu',
          },
        ],
      }),
    ];
  },
};
