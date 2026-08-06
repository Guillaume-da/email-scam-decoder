import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { parseHref } from '../../knowledge/url';
import { makeFinding } from '../make-finding';

/**
 * `C8` — un faux domaine placé avant l'arobase.
 *
 * `https://www.impots.gouv.fr@203.0.113.44/dossier` ne mène pas chez les impôts. Dans une URL, ce
 * qui précède l'arobase est un identifiant d'utilisateur, hérité d'une époque où l'on s'authentifiait
 * ainsi. Le serveur réellement contacté est ce qui suit : `203.0.113.44`.
 *
 * L'attaque est purement visuelle et l'œil tombe dedans systématiquement, parce que le domaine
 * légitime est bien là, en toutes lettres, à l'endroit où on l'attend. Aucun usage légitime
 * contemporain : les navigateurs eux-mêmes avertissent ou refusent cette forme.
 */
export const c8UserinfoUrl: Rule = {
  id: 'C8',
  category: 'c-links',
  weight: 40,
  defaultSeverity: 'high',

  detect(email) {
    const findings: Finding[] = [];

    for (const link of email.links) {
      const parsed = parseHref(link.href);
      if (parsed?.userinfo == null || parsed.host === null) continue;

      findings.push(
        makeFinding({
          ruleId: 'C8',
          category: 'c-links',
          surface: 'link-domain',
          severity: 'high',
          weight: 40,
          evidence: [
            { label: 'Ce qui est écrit avant l’arobase', value: parsed.userinfo },
            { label: 'Serveur réellement contacté', value: parsed.host },
            { label: 'Lien complet', value: link.href },
          ],
        }),
      );
    }

    return findings;
  },
};
