import type { Rule } from '../../../types/rule';
import { normalizeLabel } from '../../knowledge/brands';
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
 *
 * **Troisième exception : la réponse va à l'identité annoncée.** Une plateforme qui envoie pour le
 * compte d'un commerçant produit exactement la forme de l'attaque —
 * `boutique-lumen@caisse-vermeil.com` avec une réponse vers `direction@boutique-lumen.fr` — et pourtant l'inverse
 * du danger : la réponse arrive chez celui dont le message porte le nom, pas chez un tiers. Faux
 * positif remonté sur du vrai courrier, et cas très répandu — caisses, facturation, billetterie,
 * services d'assistance.
 *
 * Le rapprochement se fait sur le **nom** : le libellé du domaine de réponse doit correspondre au
 * nom affiché ou à la partie locale de l'expéditeur. L'égalité est exacte, jamais une inclusion :
 * `boutique-lumen-securite.tk` ne correspond pas à `boutique-lumen`, et un domaine de repli reste signalé.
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
        if (domain === senderDomain || isEspDomain(domain)) return false;
        return !announcesIdentity(domain, from.display, from.address);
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

/**
 * Le domaine de réponse porte-t-il le nom que le message affiche ?
 *
 * `Boutique Lumen <boutique-lumen@caisse-vermeil.com>` qui répond vers `boutique-lumen.fr` : la réponse va chez celui
 * qui signe. Ce n'est plus une divergence, c'est une plateforme qui envoie pour son client.
 */
function announcesIdentity(replyDomain: string, display: string | null, address: string): boolean {
  const label = compact(replyDomain.split('.')[0] ?? '');
  // Trois caractères au minimum : en deçà, la coïncidence est plus probable que la correspondance.
  if (label.length < 3) return false;

  const localPart = compact(address.split('@')[0] ?? '');
  const displayed = display === null ? '' : compact(display);

  return label === localPart || label === displayed;
}

/**
 * « Boutique Lumen » et `boutique-lumen` désignent la même chose, pas un domaine sosie.
 *
 * Les séparateurs disparaissent : un nom affiché les porte, un libellé de domaine ne le peut pas.
 * `normalizeLabel` s'arrête aux espaces, ce qui suffit pour comparer deux noms mais pas un nom à un
 * domaine.
 */
function compact(text: string): string {
  return normalizeLabel(text).replace(/\s+/g, '');
}
