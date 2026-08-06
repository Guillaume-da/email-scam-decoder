import type { Rule } from '../../../types/rule';
import { registrableDomainOf, sameRegistrableDomain } from '../../knowledge/registrable-domain';
import { makeFinding } from '../make-finding';

/**
 * `A6` — le message prétend venir de votre propre domaine, mais arrive de l'extérieur.
 *
 * Le cas le plus dangereux du §H.4 appliqué à l'identité : la victime reconnaît visuellement son
 * propre domaine et lui accorde une confiance qu'elle n'accorderait à personne d'autre. « Support
 * Informatique » depuis `it-support@votre-entreprise.fr` ouvre à peu près toutes les portes.
 *
 * La détection croise deux faits : le `From` est sur le domaine de l'utilisateur, **et**
 * l'authentification du domaine échoue. Un message interne réel passe SPF et DKIM — un message
 * usurpé venu de l'extérieur ne le peut pas, puisque l'attaquant n'a pas les clés du domaine.
 */
export const a6SelfSpoofing: Rule = {
  id: 'A6',
  category: 'a-identity',
  weight: 40,
  defaultSeverity: 'high',

  detect(email, context) {
    const from = email.from;
    if (from === null || context.userDomain === null) return [];
    if (!sameRegistrableDomain(from.domain, context.userDomain)) return [];

    // Le domaine seul ne prouve rien : c'est l'échec d'authentification qui trahit l'extérieur.
    const failed = [email.auth.spf, email.auth.dkim, email.auth.dmarc].filter(
      (result) => result.verdict === 'fail' || result.verdict === 'softfail',
    );
    if (failed.length === 0) return [];

    return [
      makeFinding({
        ruleId: 'A6',
        category: 'a-identity',
        surface: 'sender-domain',
        severity: 'high',
        weight: 40,
        evidence: [
          { label: 'Expéditeur annoncé', value: from.address },
          { label: 'Votre domaine', value: registrableDomainOf(context.userDomain) },
          {
            label: 'Authentification du domaine',
            value: `spf=${email.auth.spf.verdict} · dkim=${email.auth.dkim.verdict} · dmarc=${email.auth.dmarc.verdict}`,
          },
        ],
      }),
    ];
  },
};
