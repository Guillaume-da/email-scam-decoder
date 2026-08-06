import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { isIpLiteral, parseHref } from '../../knowledge/url';
import { makeFinding } from '../make-finding';

/**
 * `C9` — une adresse IP en guise de nom de domaine.
 *
 * `http://198.51.100.23/microsoft/login`. Aucune organisation légitime ne fait consulter ses
 * services par adresse IP : elle a un nom de domaine, c'est même la première chose qu'elle achète.
 * Une IP nue signale un serveur monté à la hâte, souvent compromis, sans certificat au nom de
 * personne — et sans domaine, il n'y a rien à vérifier ni à signaler à un registraire.
 */
export const c9IpLiteralUrl: Rule = {
  id: 'C9',
  category: 'c-links',
  weight: 30,
  defaultSeverity: 'high',

  detect(email) {
    const findings: Finding[] = [];
    const seen = new Set<string>();

    for (const link of email.links) {
      const parsed = parseHref(link.href);
      const host = parsed?.host;
      if (host == null || seen.has(host)) continue;
      if (!isIpLiteral(host)) continue;
      seen.add(host);

      findings.push(
        makeFinding({
          ruleId: 'C9',
          category: 'c-links',
          surface: 'link-domain',
          severity: 'high',
          weight: 30,
          evidence: [
            { label: 'Adresse du serveur', value: host },
            { label: 'Nom de domaine', value: 'aucun' },
            { label: 'Lien complet', value: link.href },
          ],
        }),
      );
    }

    return findings;
  },
};
