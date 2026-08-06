import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { registrableDomainOf } from '../../knowledge/registrable-domain';
import { parseHref } from '../../knowledge/url';
import { makeFinding } from '../make-finding';

/**
 * Le texte d'ancre annonce-t-il une destination ? URL complète ou domaine nu.
 *
 * Accepte les lettres non latines : un domaine affiché en cyrillique ou en grec reste une promesse
 * de destination, et c'est même le cas que la catégorie H exploitera.
 */
const LOOKS_LIKE_URL = /^(?:https?:\/\/)?(?:[\p{L}\p{N}-]+\.)+\p{L}{2,}(?:[/?#]|$)/u;

/**
 * `C4` — le texte du lien annonce une destination, le lien mène ailleurs.
 *
 * Le HTML permet d'écrire n'importe quoi entre les balises d'un lien. Afficher
 * `www.banque-meridien.fr/espace-client` tout en pointant vers `espace-meridien-verif.icu` ne
 * demande aucune compétence, et le survol — le seul contrôle possible — est impraticable sur
 * téléphone.
 *
 * **La règle exige que le texte ressemble à une adresse.** Un lien dont l'ancre est « Voir mon
 * compte » ne promet aucune destination : il ne ment pas, il n'annonce rien. Sans cette condition,
 * `C4` se déclencherait sur toute newsletter, où chaque bouton porte un libellé et pointe vers un
 * domaine de suivi.
 */
export const c4AnchorHrefMismatch: Rule = {
  id: 'C4',
  category: 'c-links',
  weight: 45,
  defaultSeverity: 'high',

  detect(email) {
    const findings: Finding[] = [];

    for (const link of email.links) {
      if (link.source !== 'html') continue;

      const announced = link.anchorText.trim();
      if (!LOOKS_LIKE_URL.test(announced)) continue;

      const announcedHost = hostFromAnnouncement(announced);
      if (announcedHost === null || link.hrefDomain === null) continue;
      if (registrableDomainOf(announcedHost) === registrableDomainOf(link.hrefDomain)) continue;

      findings.push(
        makeFinding({
          ruleId: 'C4',
          category: 'c-links',
          surface: 'anchor-text',
          severity: 'high',
          weight: 45,
          evidence: [
            { label: 'Ce que le lien affiche', value: announced },
            { label: 'Où il mène réellement', value: link.href },
          ],
        }),
      );
    }

    return findings;
  },
};

function hostFromAnnouncement(text: string): string | null {
  const withScheme = /^https?:\/\//i.test(text) ? text : `https://${text}`;
  return parseHref(withScheme)?.host ?? null;
}
