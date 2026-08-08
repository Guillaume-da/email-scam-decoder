import type { Rule } from '../../../types/rule';
import { hasKnownPublicSuffix, registrableDomainOf } from '../../knowledge/registrable-domain';
import { isEspDomain } from '../../knowledge/senders';
import { domainOf } from '../../parsing/addresses';
import { makeFinding } from '../make-finding';

/**
 * `A7` — l'identifiant du message est émis par un autre domaine que l'expéditeur.
 *
 * Signal très bruyant, et le §6 le dit lui-même. Tout routeur génère le `Message-ID` sur son propre
 * domaine : sur le corpus, il apparaît sur des newsletters, des notifications SaaS et des messages
 * transactionnels tous parfaitement légitimes.
 *
 * Conservé à poids très faible parce qu'il a une valeur réelle **en combinaison** : associé à une
 * divergence d'enveloppe et à un échec d'alignement, il confirme que le message n'a pas été émis
 * par l'infrastructure qu'il prétend. Seul, il ne doit jamais faire franchir un seuil — d'où
 * 6 points, sous le premier palier.
 */
export const a7MessageIdMismatch: Rule = {
  id: 'A7',
  category: 'a-identity',
  weight: 6,
  defaultSeverity: 'info',

  detect(email) {
    const from = email.from;
    if (from === null || email.messageId === null) return [];

    const idDomain = domainOf(email.messageId);
    if (idDomain.length === 0) return [];
    /**
     * Un nom d'hôte interne n'est pas un domaine, et ne diverge de rien.
     *
     * La DGFiP émet ses identifiants sur `…@iusyjiu253.pnma` : le nom de la machine dans son
     * réseau. `.pnma` n'est pas un TLD, il n'y a rien à comparer au domaine de l'expéditeur, et le
     * présenter comme un « autre domaine » laisse croire à une divergence là où il n'y a qu'une
     * convention d'infrastructure. Ce que la règle perd — un identifiant forgé sous un TLD trop
     * récent pour la liste publique — vaut six points, sous le premier palier.
     */
    if (!hasKnownPublicSuffix(idDomain)) return [];

    /**
     * Un identifiant émis par un prestataire d'envoi est le cas nominal, pas une divergence.
     *
     * Anthropic facture par Stripe, qui expédie par Amazon SES : le `Message-ID` porte
     * `email.amazonses.com`. C'est exactement ce que la liste des ESP décrit — et la règle ne la
     * consultait pas, alors que `C5` s'en sert depuis toujours pour la même raison.
     */
    if (isEspDomain(registrableDomainOf(idDomain))) return [];
    // Même correction que `A4` : un identifiant émis par `mail.exemple.fr` pour un expéditeur en
    // `exemple.fr` ne diverge pas — c'est le même domaine, et le dire serait faux.
    if (registrableDomainOf(idDomain) === registrableDomainOf(from.domain)) return [];

    return [
      makeFinding({
        ruleId: 'A7',
        category: 'a-identity',
        surface: 'sender-domain',
        severity: 'info',
        weight: 6,
        confidence: 0.7,
        evidence: [
          { label: 'Domaine de l’expéditeur', value: from.domain },
          { label: 'Domaine de l’identifiant du message', value: idDomain },
        ],
      }),
    ];
  },
};
