import type { Rule } from '../../../types/rule';
import { registrableDomainOf } from '../../knowledge/registrable-domain';
import { domainOf } from '../../parsing/addresses';
import { makeFinding } from '../make-finding';

/**
 * `A4` — l'adresse de l'enveloppe diffère de l'adresse visible.
 *
 * Un message a deux expéditeurs : celui de l'enveloppe SMTP, où reviennent les erreurs de
 * distribution (`Return-Path`), et celui de l'en-tête, que la victime lit (`From`). L'attaquant ne
 * contrôle pas toujours les deux.
 *
 * **Poids délibérément faible.** La divergence est le fonctionnement normal de tout routeur : une
 * newsletter légitime part de `bounces+…@em4471.exemple.fr` pour un `From` en `exemple.fr`. Vérifié
 * sur le corpus, le signal apparaît sur cinq fixtures parfaitement légitimes. Il n'a de valeur
 * qu'associé à d'autres : à 8 points, il ne fait franchir aucun seuil à lui seul, ce qui est
 * exactement son rôle.
 *
 * **La comparaison porte sur le domaine enregistrable.** Elle portait d'abord sur l'hôte complet,
 * pour rendre la divergence visible dans l'onglet technique. C'était une erreur, remontée sur du
 * vrai courrier : `support@npmjs.com` avec une enveloppe en
 * `…@us-west-2-amazonses.npmjs.com` était signalé comme divergent, alors que c'est un MAIL FROM
 * personnalisé sous le domaine de l'expéditeur — c'est-à-dire exactement la configuration
 * *alignée*, celle que l'alignement SPF souple accepte. Annoncer « ils diffèrent » sur deux
 * adresses du même domaine est faux, et l'expliquer ensuite ne le rattrape pas.
 */
export const a4ReturnPathMismatch: Rule = {
  id: 'A4',
  category: 'a-identity',
  weight: 8,
  defaultSeverity: 'low',

  detect(email) {
    const from = email.from;
    if (from === null || email.returnPath === null) return [];

    const envelopeDomain = domainOf(email.returnPath);
    if (envelopeDomain.length === 0) return [];
    if (registrableDomainOf(envelopeDomain) === registrableDomainOf(from.domain)) return [];

    return [
      makeFinding({
        ruleId: 'A4',
        category: 'a-identity',
        surface: 'sender-domain',
        severity: 'low',
        weight: 8,
        confidence: 0.8,
        evidence: [
          { label: 'Expéditeur visible', value: from.address },
          { label: 'Adresse de l’enveloppe', value: email.returnPath },
        ],
      }),
    ];
  },
};
