import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { findInvisibleCharacters, unmask } from '../../knowledge/invisible';
import { makeFinding } from '../make-finding';
import { surfacesOf } from './surfaces';

/**
 * `H3` — des caractères invisibles sont insérés dans le texte.
 *
 * Ils ne s'affichent pas, mais ils comptent pour les machines : `mot de p[U+200B]asse` ne contient
 * plus le mot « passe » pour un filtre lexical, alors que l'œil le lit normalement. C'est un
 * contournement des règles de la catégorie E, et il fonctionne sur à peu près tous les filtres.
 *
 * La valeur de la règle tient entièrement à ses **exclusions** (§H.5). Un `U+200D` entre deux emoji
 * assemble une famille, un `U+200C` en persan est grammaticalement obligatoire, un trait d'union
 * conditionnel est une césure de gabarit. Les trois sont écartés en contexte, pas par une liste
 * d'exceptions figée.
 */
export const h3InvisibleCharacters: Rule = {
  id: 'H3',
  category: 'h-charset',
  weight: 25,
  defaultSeverity: 'medium',

  detect(email) {
    const findings: Finding[] = [];

    for (const surface of surfacesOf(email)) {
      const hits = findInvisibleCharacters(surface.value);
      if (hits.length === 0) continue;

      const first = hits[0];
      if (first === undefined) continue;

      findings.push(
        makeFinding({
          ruleId: 'H3',
          category: 'h-charset',
          surface: surface.surface,
          severity: 'medium',
          weight: 25,
          evidence: [
            { label: 'Où', value: surface.origin },
            { label: 'Nombre de caractères invisibles', value: `${hits.length}` },
            {
              label: 'Caractères trouvés',
              value: [...new Set(hits.map((hit) => `${hit.codePoint} (${hit.name})`))].join(', '),
            },
            { label: 'Démasqué', value: excerptAround(surface.value, first.index) },
          ],
        }),
      );
    }

    return findings;
  },
};

/** Un extrait démasqué autour de la première occurrence : le §H.8 veut du visible, pas un compteur. */
function excerptAround(text: string, index: number, radius = 25): string {
  const start = Math.max(0, index - radius);
  const end = Math.min(text.length, index + radius);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < text.length ? '…' : '';
  return `${prefix}${unmask(text.slice(start, end))}${suffix}`;
}
