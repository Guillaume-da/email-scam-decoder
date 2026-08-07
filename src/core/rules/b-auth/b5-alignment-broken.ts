import type { Rule } from '../../../types/rule';
import { registrableDomainOf } from '../../knowledge/registrable-domain';
import { makeFinding } from '../make-finding';

/**
 * `B5` — la signature est valide, mais pas au nom du domaine affiché.
 *
 * L'alignement est le cœur de DMARC, et le point le moins intuitif du courrier électronique : une
 * signature DKIM valide ne dit rien de l'expéditeur affiché. Elle prouve seulement que *quelqu'un*
 * a signé le message. Si `d=mailer-relay-88.xyz` signe un message dont le `De` annonce
 * `banque-meridien.fr`, la signature est parfaitement valide — et parfaitement hors sujet.
 *
 * Un message ESP porte **plusieurs** signatures : celle de l'expéditeur et celle du routeur. La
 * règle cherche donc s'il en existe **une** alignée, et ne se contente pas d'examiner la première.
 * Vérifié sur un message réel : une notification transactionnelle ordinaire porte `d=whimsical.com`
 * et `d=sendgrid.info`. Prendre la première venue produirait un faux positif à chaque envoi ESP.
 */
export const b5AlignmentBroken: Rule = {
  id: 'B5',
  category: 'b-auth',
  weight: 25,
  defaultSeverity: 'high',

  detect(email) {
    const from = email.from;
    if (from === null) return [];
    if (email.auth.dkim.verdict !== 'pass') return [];

    /**
     * DMARC valide : le propriétaire du domaine a déjà tranché.
     *
     * DMARC exige l'alignement d'au moins un des deux mécanismes. S'il passe, c'est que la
     * politique publiée par le domaine affiché est satisfaite — signer par un tiers est alors un
     * choix de son propriétaire, pas une anomalie. Sans cette sortie, tout routeur qui signe de son
     * propre domaine tout en alignant l'enveloppe déclenchait la règle : mesuré sur un envoi Brevo
     * du corpus légitime, qui partait en `suspect` pour cette seule raison.
     *
     * L'échec DMARC, lui, reste couvert par `B3`.
     */
    if (email.auth.dmarc.verdict === 'pass') return [];

    const senderDomain = registrableDomainOf(from.domain);
    const signingDomains = [
      email.auth.dkim.domain,
      ...email.auth.dkimSignatures.map((signature) => signature.domain),
    ]
      .filter((domain): domain is string => domain !== null && domain.length > 0)
      .map(registrableDomainOf);

    if (signingDomains.length === 0) return [];
    if (signingDomains.includes(senderDomain)) return [];

    return [
      makeFinding({
        ruleId: 'B5',
        category: 'b-auth',
        surface: 'sender-domain',
        severity: 'high',
        weight: 25,
        evidence: [
          { label: 'Domaine affiché', value: senderDomain },
          { label: 'Domaine ayant réellement signé', value: [...new Set(signingDomains)].join(', ') },
        ],
      }),
    ];
  },
};
