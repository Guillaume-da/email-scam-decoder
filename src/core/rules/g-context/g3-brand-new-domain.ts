import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { brandsMentionedIn } from '../../knowledge/brands';
import { registrableDomainOf } from '../../knowledge/registrable-domain';
import { makeFinding } from '../make-finding';

/**
 * `G3` — vous recevez habituellement cette marque depuis un autre domaine.
 *
 * Différent de `A1` : ici la marque citée n'est pas forcément au catalogue, c'est **votre propre
 * historique** qui fait référence. Si votre banque vous écrit depuis le même domaine depuis deux
 * ans et qu'un message arrive d'ailleurs en portant son nom, l'anomalie est dans l'écart, pas dans
 * le domaine lui-même.
 *
 * Muette tant que le carnet ne contient pas ce couple marque/domaine — c'est la contrepartie
 * assumée du démarrage à froid (ADR 003).
 */
export const g3BrandNewDomain: Rule = {
  id: 'G3',
  category: 'g-context',
  weight: 25,
  defaultSeverity: 'high',

  detect(email, context) {
    const from = email.from;
    if (from === null || from.display === null) return [];
    if (context.knownSenderDomains.length === 0) return [];

    const senderDomain = registrableDomainOf(from.domain);
    const findings: Finding[] = [];

    for (const brand of brandsMentionedIn(from.display)) {
      // Le domaine habituel : celui du carnet qui appartient à cette marque.
      const usual = context.knownSenderDomains.find((known) =>
        brand.domains.includes(registrableDomainOf(known.domain)),
      );
      if (usual === undefined) continue;
      if (registrableDomainOf(usual.domain) === senderDomain) continue;

      findings.push(
        makeFinding({
          ruleId: 'G3',
          category: 'g-context',
          surface: 'sender-domain',
          severity: 'high',
          weight: 25,
          evidence: [
            { label: 'Marque annoncée', value: brand.name },
            { label: 'Domaine habituel', value: registrableDomainOf(usual.domain) },
            { label: 'Domaine de ce message', value: senderDomain },
            { label: 'Messages déjà reçus du domaine habituel', value: `${usual.messageCount}` },
          ],
        }),
      );
    }

    return findings;
  },
};
