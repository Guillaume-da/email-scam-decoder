import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { decodeTagCharacters, isTagCharacter } from '../../knowledge/invisible';
import { makeFinding } from '../make-finding';
import { surfacesOf } from './surfaces';

/**
 * `H5` — de l'ASCII transporté en caractères invisibles.
 *
 * Le bloc `U+E0000`–`U+E007F` reproduit tout l'ASCII sous une forme qui ne s'affiche nulle part.
 * Un message peut donc contenir un texte complet — instructions, adresse, contenu — que ni la
 * victime ni un filtre lexical ne verront, et qu'un système en aval interprétera pourtant.
 *
 * Ces caractères n'ont aucun usage légitime en dehors des drapeaux régionaux, où ils suivent
 * immédiatement un indicateur de pays. Toute autre occurrence est intentionnelle.
 */
export const h5TagCharacters: Rule = {
  id: 'H5',
  category: 'h-charset',
  weight: 40,
  defaultSeverity: 'high',

  detect(email) {
    const findings: Finding[] = [];

    for (const surface of surfacesOf(email)) {
      const tagged = [...surface.value].filter(isTagCharacter);
      if (tagged.length === 0) continue;

      const smuggled = decodeTagCharacters(surface.value);

      findings.push(
        makeFinding({
          ruleId: 'H5',
          category: 'h-charset',
          surface: surface.surface,
          severity: 'high',
          weight: 40,
          evidence: [
            { label: 'Où', value: surface.origin },
            { label: 'Caractères invisibles transportés', value: `${tagged.length}` },
            {
              label: 'Texte caché reconstitué',
              value: smuggled.length > 0 ? smuggled : '(illisible)',
            },
          ],
        }),
      );
    }

    return findings;
  },
};
