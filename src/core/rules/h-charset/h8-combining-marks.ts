import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { tokenize } from '../../knowledge/confusable';
import { makeFinding } from '../make-finding';
import { surfacesOf } from './surfaces';

/** Marques combinantes : accents et diacritiques qui se superposent à la lettre précédente. */
const COMBINING = /\p{Mn}|\p{Mc}|\p{Me}/u;

/** Au-delà de deux diacritiques par lettre, aucune écriture vivante ne suit (§H.5). */
const MAX_PER_BASE = 2;

/**
 * `H8` — empilement de marques combinantes.
 *
 * Une lettre peut porter plusieurs accents superposés. Le français en emploie un, le vietnamien et
 * le grec polytonique jusqu'à deux. Au-delà, le rendu déborde et sert soit à saturer l'affichage,
 * soit à faire diverger deux chaînes que l'œil lit comme identiques.
 *
 * **Le seuil est le tout de la règle** : le fixer à un signalerait le français, le fixer trop haut
 * ne signalerait plus rien. Deux, conformément au §H.5.
 */
export const h8CombiningMarks: Rule = {
  id: 'H8',
  category: 'h-charset',
  weight: 10,
  defaultSeverity: 'low',

  detect(email) {
    const findings: Finding[] = [];
    const seen = new Set<string>();

    for (const surface of surfacesOf(email)) {
      for (const token of tokenize(surface.value)) {
        const worst = maxMarksPerBase(token);
        if (worst <= MAX_PER_BASE || seen.has(token)) continue;
        seen.add(token);

        findings.push(
          makeFinding({
            ruleId: 'H8',
            category: 'h-charset',
            surface: surface.surface,
            severity: 'low',
            weight: 10,
            evidence: [
              { label: 'Où', value: surface.origin },
              { label: 'Mot concerné', value: token },
              { label: 'Diacritiques empilés sur une même lettre', value: `${worst}` },
              { label: 'Une fois les accents retirés', value: stripMarks(token) },
            ],
          }),
        );
      }
    }

    return findings;
  },
};

function maxMarksPerBase(token: string): number {
  let worst = 0;
  let run = 0;

  for (const character of token.normalize('NFD')) {
    if (COMBINING.test(character)) {
      run += 1;
      worst = Math.max(worst, run);
    } else {
      run = 0;
    }
  }
  return worst;
}

function stripMarks(token: string): string {
  return token.normalize('NFD').replace(/\p{Mn}|\p{Mc}|\p{Me}/gu, '');
}
