import type { Rule } from '../../../types/rule';
import { brandByDomain } from '../../knowledge/brands';
import { registrableDomainOf } from '../../knowledge/registrable-domain';
import { makeFinding } from '../make-finding';

/**
 * `B3` — la politique du domaine est violée.
 *
 * DMARC est le verdict qui compte : il combine SPF et DKIM et exige en plus que le domaine validé
 * soit **celui que la victime voit**. Un échec DMARC signifie que le domaine affiché en `De` a
 * publié des règles que ce message ne respecte pas.
 *
 * **Couperet quand le `From` est une marque grand public** (§7). Une marque qui publie
 * `p=REJECT` demande explicitement qu'on rejette ce qui échoue : un message qui prétend venir de
 * `paypal.com` en violant sa propre politique n'a pas d'explication innocente.
 *
 * **Garde-fou contre les listes de diffusion.** Un relais casse SPF et souvent DMARC par
 * fonctionnement normal, et `B3` étant couperet, tout message de liste partirait en `danger` — le
 * scénario de désinstallation du §2.5. Une chaîne ARC valide conserve le verdict d'avant le relais,
 * et `List-Id` signale le contexte : leur présence retire le couperet. Voir ADR 003.
 */
export const b3DmarcFail: Rule = {
  id: 'B3',
  category: 'b-auth',
  weight: 25,
  defaultSeverity: 'high',

  detect(email) {
    if (email.auth.dmarc.verdict !== 'fail') return [];
    const from = email.from;
    if (from === null) return [];

    const senderDomain = registrableDomainOf(from.domain);
    const brand = brandByDomain(senderDomain);

    // Un relais de liste conserve le verdict d'origine dans la chaîne ARC : si elle est intacte,
    // l'échec s'explique par la réexpédition, pas par une usurpation.
    const relayed =
      email.listId !== null && email.auth.arc.some((seal) => seal.dmarc.verdict === 'pass');

    return [
      makeFinding({
        ruleId: 'B3',
        category: 'b-auth',
        surface: 'sender-domain',
        severity: brand !== null && !relayed ? 'critical' : 'high',
        weight: 25,
        ...(brand !== null && !relayed ? { isCritical: true } : {}),
        evidence: [
          { label: 'Domaine annoncé', value: senderDomain },
          { label: 'Vérification DMARC', value: 'échec' },
          ...(brand === null ? [] : [{ label: 'Marque usurpée', value: brand.name }]),
          ...(relayed
            ? [{ label: 'Contexte', value: 'message relayé par une liste de diffusion (ARC valide)' }]
            : []),
          ...(email.auth.dmarc.raw === null
            ? []
            : [{ label: 'Verdict du serveur de réception', value: email.auth.dmarc.raw }]),
        ],
      }),
    ];
  },
};
