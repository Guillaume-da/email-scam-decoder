import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { isMixedScript, scriptsIn, tokenize } from '../../knowledge/confusable';
import { unmask } from '../../knowledge/invisible';
import { makeFinding } from '../make-finding';
import { surfacesOf } from './surfaces';

/**
 * `H1` — un même mot mélange plusieurs écritures.
 *
 * Le point décisif du §H.1 : **on raisonne au niveau du mot, jamais du message.** Un message peut
 * légitimement contenir du grec, du latin et de l'arabe — c'est le cas de toute correspondance
 * internationale. Un *mot* qui mélange cyrillique et latin n'a pratiquement aucune justification :
 * aucune langue ne s'écrit ainsi.
 *
 * C'est cette distinction qui sépare une règle utilisable d'une règle qui signale tout message non
 * francophone.
 */
/** Un mot sans le moindre caractère hors ASCII ne peut mélanger aucune écriture. */
const ASCII_ONLY = /^[\x20-\x7E]*$/;

export const h1MixedScript: Rule = {
  id: 'H1',
  category: 'h-charset',
  weight: 35,
  defaultSeverity: 'high',

  detect(email) {
    const findings: Finding[] = [];
    const seen = new Set<string>();

    for (const surface of surfacesOf(email)) {
      // Un domaine se découpe sur les points : `paypal` et `com` sont deux mots distincts.
      const tokens =
        surface.surface === 'sender-domain' || surface.surface === 'link-domain'
          ? surface.value.split(/[.@-]/)
          : tokenize(surface.value);

      for (const token of tokens) {
        // Un mot entièrement ASCII est latin ou neutre : il ne peut pas mélanger deux écritures.
        // Le raccourci évite d'appeler `isMixedScript` sur l'immense majorité des mots d'un
        // message ordinaire, sans changer un seul verdict.
        if (token.length < 2 || ASCII_ONLY.test(token)) continue;
        if (!isMixedScript(token) || seen.has(token)) continue;
        seen.add(token);

        findings.push(
          makeFinding({
            ruleId: 'H1',
            category: 'h-charset',
            surface: surface.surface,
            severity: 'high',
            weight: 35,
            evidence: [
              { label: 'Mot concerné', value: token },
              { label: 'Écritures mélangées', value: scriptsIn(token).join(' + ') },
              { label: 'Où', value: surface.origin },
              { label: 'Démasqué', value: unmask(token) },
            ],
          }),
        );
      }
    }

    return findings;
  },
};
