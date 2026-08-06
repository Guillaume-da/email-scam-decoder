import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { skeleton } from '../../knowledge/confusable';
import { makeFinding } from '../make-finding';
import { surfacesOf } from './surfaces';

/**
 * Alphanumériques mathématiques, pleine chasse, petites capitales, caractères encerclés.
 * Tous rendent un texte lisible sans être composé des lettres qu'il paraît contenir.
 */
const DECORATIVE =
  /[\u{1D400}-\u{1D7FF}\u{FF01}-\u{FF5E}\u{1F150}-\u{1F189}\u{24B6}-\u{24E9}\u{1D2C}-\u{1D6A}ᴀ-ᶿ]/u;

/**
 * `H6` — Unicode décoratif dans le sujet ou le nom affiché.
 *
 * `𝗽𝗮𝘆𝗽𝗮𝗹` se lit « paypal » mais n'en contient aucune lettre : les filtres lexicaux passent à
 * côté, l'œil non. Même chose pour la pleine chasse `ｐａｙｐａｌ` et les petites capitales.
 *
 * **Gravité faible, et c'est délibéré.** Le marketing légitime en use abondamment pour attirer
 * l'œil dans une boîte de réception encombrée : le corpus contient une newsletter authentifiée qui
 * en fait exactement cela. Le §H.5 impose de rester au niveau `info` chez un expéditeur connu et
 * authentifié — ce que le poids traduit ici, sans exception à maintenir.
 */
export const h6DecorativeUnicode: Rule = {
  id: 'H6',
  category: 'h-charset',
  weight: 6,
  defaultSeverity: 'info',

  detect(email) {
    const findings: Finding[] = [];

    for (const surface of surfacesOf(email)) {
      if (surface.surface !== 'subject' && surface.surface !== 'display-name') continue;
      if (!DECORATIVE.test(surface.value)) continue;

      findings.push(
        makeFinding({
          ruleId: 'H6',
          category: 'h-charset',
          surface: surface.surface,
          severity: 'info',
          weight: 6,
          confidence: 0.8,
          evidence: [
            { label: 'Où', value: surface.origin },
            { label: 'Ce qui est affiché', value: surface.value },
            { label: 'Lettres réellement employées', value: skeleton(surface.value) },
          ],
        }),
      );
    }

    return findings;
  },
};
