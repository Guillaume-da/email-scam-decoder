import type { Rule } from '../../../types/rule';
import { registrableDomainOf } from '../../knowledge/registrable-domain';
import { isEspDomain } from '../../knowledge/senders';
import { parseHref } from '../../knowledge/url';
import { makeFinding } from '../make-finding';

/**
 * `G5` — le lien de désinscription mène chez un tiers sans rapport.
 *
 * `List-Unsubscribe` est un en-tête technique que peu de gens regardent, et c'est ce qui en fait un
 * bon révélateur : un envoi légitime le fait pointer vers l'expéditeur ou son prestataire, tous
 * deux identifiables. Un domaine sans rapport y signale une infrastructure d'envoi qui n'a rien à
 * voir avec l'identité annoncée.
 */
export const g5UnsubscribeMismatch: Rule = {
  id: 'G5',
  category: 'g-context',
  weight: 12,
  defaultSeverity: 'low',

  detect(email) {
    const from = email.from;
    const header = email.listUnsubscribe;
    if (from === null || header === null) return [];

    const senderDomain = registrableDomainOf(from.domain);

    for (const match of header.matchAll(/<([^>]+)>/g)) {
      const target = match[1];
      if (target === undefined || target.startsWith('mailto:')) continue;

      const host = parseHref(target)?.registrable;
      if (host === null || host === undefined) continue;
      if (host === senderDomain || isEspDomain(host)) continue;

      return [
        makeFinding({
          ruleId: 'G5',
          category: 'g-context',
          surface: 'link-domain',
          severity: 'low',
          weight: 12,
          evidence: [
            { label: 'Expéditeur', value: senderDomain },
            { label: 'Désinscription hébergée par', value: host },
            { label: 'Lien complet', value: target },
          ],
        }),
      ];
    }

    return [];
  },
};
