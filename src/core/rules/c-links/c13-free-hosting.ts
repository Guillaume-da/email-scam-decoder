import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { isFreeHosting } from '../../knowledge/senders';
import { effectiveTargetOf } from '../../knowledge/url';
import { makeFinding } from '../make-finding';

/**
 * `C13` — la page d'atterrissage est sur un hébergeur gratuit.
 *
 * Firebase, Netlify, Vercel, Google Forms, les passerelles IPFS : n'importe qui y publie un
 * formulaire en quelques minutes, sous un domaine qui inspire confiance parce qu'il appartient à un
 * grand acteur. C'est devenu l'hébergement par défaut des pages de collecte d'identifiants, et le
 * certificat valide qui va avec supprime le dernier repère visuel dont disposait la victime.
 *
 * Le signal porte sur l'incohérence, pas sur l'hébergeur : une entreprise qui vous demande de vous
 * connecter le fait sur son propre domaine, jamais sur une page publiée gratuitement chez un tiers.
 */
export const c13FreeHosting: Rule = {
  id: 'C13',
  category: 'c-links',
  weight: 30,
  defaultSeverity: 'high',

  detect(email) {
    const findings: Finding[] = [];
    const seen = new Set<string>();

    for (const link of email.links) {
      const target = effectiveTargetOf(link.href);
      const host = target?.host;
      if (host == null || seen.has(host)) continue;
      if (!isFreeHosting(host)) continue;
      seen.add(host);

      findings.push(
        makeFinding({
          ruleId: 'C13',
          category: 'c-links',
          surface: 'link-domain',
          severity: 'high',
          weight: 30,
          evidence: [
            { label: 'Page hébergée sur', value: host },
            { label: 'Expéditeur annoncé', value: email.from?.address ?? '—' },
            { label: 'Lien complet', value: link.href },
          ],
        }),
      );
    }

    return findings;
  },
};
