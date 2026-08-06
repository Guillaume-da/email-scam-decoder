import type { Rule } from '../../../types/rule';
import { registrableDomainOf } from '../../knowledge/registrable-domain';
import { makeFinding } from '../make-finding';

/**
 * `G4` — même expéditeur, infrastructure différente.
 *
 * L'adresse est celle d'un correspondant connu, mais le domaine qui authentifie le message a
 * changé. Cela arrive légitimement — un changement de prestataire d'envoi — et cela arrive aussi
 * quand un compte est compromis et exploité depuis ailleurs.
 *
 * La règle ne tranche pas : elle signale un changement que l'utilisateur est le mieux placé pour
 * interpréter, puisqu'il connaît son correspondant.
 */
export const g4UnusualInfrastructure: Rule = {
  id: 'G4',
  category: 'g-context',
  weight: 20,
  defaultSeverity: 'medium',

  detect(email, context) {
    const from = email.from;
    if (from === null) return [];

    const known = context.knownContacts.find(
      (contact) => contact.address.toLowerCase() === from.address.toLowerCase(),
    );
    if (known === undefined || known.authDomain.length === 0) return [];

    const signing = email.auth.dkim.domain;
    if (signing === null) return [];

    const usual = registrableDomainOf(known.authDomain);
    const current = registrableDomainOf(signing);
    if (usual === current) return [];

    return [
      makeFinding({
        ruleId: 'G4',
        category: 'g-context',
        surface: 'sender-domain',
        severity: 'medium',
        weight: 20,
        evidence: [
          { label: 'Correspondant', value: from.address },
          { label: 'Infrastructure habituelle', value: usual },
          { label: 'Infrastructure de ce message', value: current },
          { label: 'Messages déjà échangés', value: `${known.messageCount}` },
        ],
      }),
    ];
  },
};
