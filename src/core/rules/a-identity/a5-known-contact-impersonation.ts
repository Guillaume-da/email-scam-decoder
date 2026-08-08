import type { Rule } from '../../../types/rule';
import { normalizeLabel } from '../../knowledge/brands';
import { sameRegistrableDomain } from '../../knowledge/registrable-domain';
import { makeFinding } from '../make-finding';

/**
 * `A5` — quelqu'un se fait passer pour un contact que vous connaissez.
 *
 * Règle couperet (§7), et la plus importante du carnet appris. C'est le mécanisme de la fraude au
 * président et du faux collègue : le nom affiché est celui d'une personne réelle de votre
 * entourage, l'adresse est nouvelle. Rien dans les en-têtes n'est falsifié — l'authentification
 * peut être parfaitement valide, l'attaquant envoyant depuis un compte qui lui appartient.
 *
 * C'est le test qui départage un vrai moteur d'un simple vérificateur d'en-têtes : `scenario-02`
 * n'a ni lien, ni pièce jointe, ni anomalie technique.
 *
 * **Même domaine, autre boîte : ce n'est pas une usurpation.** La campagne en lot sur du courrier
 * enregistré (ADR 021) a sorti en `Danger` un message de double authentification parfaitement
 * légitime : la banque avait écrit une première fois depuis `ne-pas-repondre@`, et le code arrivait
 * de `securite@`, sous le même nom affiché et le même domaine. Une organisation écrit couramment
 * depuis plusieurs boîtes — `noreply@`, `alerte@`, `service-client@` — et la règle étant couperet,
 * chacun de ces messages partait en `Danger`.
 *
 * L'exemption ne coûte rien à la détection : le scénario visé est un attaquant qui écrit depuis un
 * domaine **qu'il contrôle**. S'il peut émettre depuis le domaine légitime, ce n'est plus `A5` qui
 * protège — il a déjà gagné bien avant.
 *
 * **Un seul message ne fait pas une identité.** La campagne en lot (ADR 021) a montré le carnet
 * travaillant pour l'attaquant, ce que sa propre documentation prétendait empêcher : la fixture
 * d'attaque est authentifiée sur `gmail.com`, et tant que le vrai contact n'est pas encore connu,
 * `A5` n'a rien à quoi la comparer — elle sort donc à `aucun` et **entre au carnet**. Le message
 * suivant du **vrai** correspondant se voyait alors accusé, l'interface désignant l'adresse de
 * l'attaquant comme « adresse habituelle de ce contact ».
 *
 * D'où le seuil : un contact ne peut accuser qu'à partir de deux messages reçus. Un attaquant peut
 * fabriquer une apparition ; en soutenir plusieurs le rapproche du correspondant qu'il imite, ce
 * qu'il cherche justement à éviter. Le prix est réel et assumé : usurper quelqu'un dont on n'a reçu
 * qu'un seul message ne se voit pas. Le principe 5 tranche — un faux positif coûte plus cher, et
 * celui-là accusait un collègue authentifié sur la foi d'un message d'inconnu.
 */

/** Nombre de messages qu'un contact doit avoir envoyés avant que son nom fasse autorité. */
const MIN_SIGHTINGS = 2;
export const a5KnownContactImpersonation: Rule = {
  id: 'A5',
  category: 'a-identity',
  weight: 60,
  defaultSeverity: 'critical',

  detect(email, context) {
    const from = email.from;
    if (from === null || from.display === null) return [];

    const displayed = normalizeLabel(from.display);
    if (displayed.length === 0) return [];

    const impersonated = context.knownContacts.find((contact) => {
      if (normalizeLabel(contact.displayName) !== displayed) return false;
      if (contact.address.toLowerCase() === from.address.toLowerCase()) return false;

      // Un seul message ne fait pas une identité : voir le commentaire d'en-tête.
      if (contact.messageCount < MIN_SIGHTINGS) return false;

      // Le domaine enregistrable, pas l'hôte : `securite@mail.banque.fr` et
      // `ne-pas-repondre@banque.fr` sont la même organisation.
      const knownDomain = contact.address.split('@')[1] ?? '';
      return !sameRegistrableDomain(knownDomain, from.domain);
    });
    if (impersonated === undefined) return [];

    return [
      makeFinding({
        ruleId: 'A5',
        category: 'a-identity',
        surface: 'display-name',
        severity: 'critical',
        weight: 60,
        isCritical: true,
        evidence: [
          { label: 'Nom affiché', value: from.display },
          { label: 'Adresse habituelle de ce contact', value: impersonated.address },
          { label: 'Adresse de ce message', value: from.address },
          { label: 'Messages déjà reçus de l’adresse habituelle', value: `${impersonated.messageCount}` },
        ],
      }),
    ];
  },
};
