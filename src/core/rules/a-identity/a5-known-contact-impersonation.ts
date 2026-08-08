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
 */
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
