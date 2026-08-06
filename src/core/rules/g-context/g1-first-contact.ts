import type { Rule } from '../../../types/rule';
import { registrableDomainOf } from '../../knowledge/registrable-domain';
import { isEspDomain } from '../../knowledge/senders';
import { makeFinding } from '../make-finding';

/**
 * `G1` — premier message venu de ce domaine.
 *
 * Signal contextuel faible, mais **amplificateur** : c'est sa fonction dans le catalogue. Une
 * demande d'identifiants d'un correspondant habituel et la même demande d'un inconnu n'ont pas la
 * même portée, et seule cette règle porte la différence.
 *
 * Elle est muette au démarrage : le carnet est vide à l'installation et se remplit à mesure. C'est
 * assumé et consigné (ADR 003) — un amorçage supposerait de relire les anciens messages, donc des
 * requêtes supplémentaires, et resterait un opt-in.
 */
export const g1FirstContact: Rule = {
  id: 'G1',
  category: 'g-context',
  weight: 10,
  defaultSeverity: 'info',

  detect(email, context) {
    const from = email.from;
    if (from === null) return [];
    // Sans carnet, tout message serait un premier contact : la règle se tait plutôt que de crier.
    if (context.knownSenderDomains.length === 0 && context.knownContacts.length === 0) return [];

    const domain = registrableDomainOf(from.domain);
    if (isEspDomain(domain)) return [];

    const knownDomain = context.knownSenderDomains.some(
      (known) => registrableDomainOf(known.domain) === domain,
    );
    const knownContact = context.knownContacts.some(
      (contact) => registrableDomainOf(contact.address.split('@')[1] ?? '') === domain,
    );
    if (knownDomain || knownContact) return [];

    return [
      makeFinding({
        ruleId: 'G1',
        category: 'g-context',
        surface: 'sender-domain',
        severity: 'info',
        weight: 10,
        evidence: [
          { label: 'Domaine de l’expéditeur', value: domain },
          { label: 'Messages déjà reçus de ce domaine', value: 'aucun' },
        ],
      }),
    ];
  },
};
