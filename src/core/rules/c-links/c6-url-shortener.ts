import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { isShortener } from '../../knowledge/senders';
import { parseHref } from '../../knowledge/url';
import { makeFinding } from '../make-finding';

/**
 * `C6` — un raccourcisseur masque la destination.
 *
 * Le service n'a rien d'illégitime : c'est l'opacité qui compte. Un lien raccourci retire à
 * l'utilisateur le seul contrôle dont il dispose — lire l'adresse avant de cliquer. Et la
 * résoudre demanderait une requête réseau, que le §2.1 interdit : on signale donc l'opacité, sans
 * pouvoir dire ce qu'elle cache.
 *
 * Poids modéré : les raccourcisseurs restent courants dans les communications légitimes.
 */
export const c6UrlShortener: Rule = {
  id: 'C6',
  category: 'c-links',
  weight: 15,
  defaultSeverity: 'low',

  detect(email) {
    const findings: Finding[] = [];
    const seen = new Set<string>();

    for (const link of email.links) {
      const parsed = parseHref(link.href);
      const domain = parsed?.registrable;
      if (domain === null || domain === undefined || seen.has(domain)) continue;
      if (!isShortener(domain)) continue;
      seen.add(domain);

      findings.push(
        makeFinding({
          ruleId: 'C6',
          category: 'c-links',
          surface: 'link-domain',
          severity: 'low',
          weight: 15,
          evidence: [
            { label: 'Service de raccourcissement', value: domain },
            { label: 'Lien complet', value: link.href },
            { label: 'Destination réelle', value: 'inconnue — elle ne peut être lue sans cliquer' },
          ],
        }),
      );
    }

    return findings;
  },
};
