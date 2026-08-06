import type { Rule } from '../../../types/rule';
import { makeFinding } from '../make-finding';

/** Une longue suite base64 dans le HTML : du contenu soustrait à toute lecture. */
const BASE64_BLOB = /(?:[A-Za-z0-9+/]{80,}={0,2})/;
const ESCAPED_HTML = /(?:%3C|\\u003c|&#x?0*6[35];)/i;

/**
 * `F5` — HTML obfusqué.
 *
 * Du contenu encodé en base64, échappé en entités numériques ou en séquences `\\u`, reconstruit à
 * l'affichage. La page finale est normale ; ce qui transite ne l'est pas, et aucun analyseur de
 * liens ne peut lire ce qu'il ne peut pas décoder.
 *
 * L'obfuscation n'a qu'une raison d'être dans un courrier : empêcher l'inspection. Un gabarit
 * légitime n'a rien à cacher à un filtre.
 */
export const f5ObfuscatedHtml: Rule = {
  id: 'F5',
  category: 'f-evasion',
  weight: 20,
  defaultSeverity: 'medium',

  detect(email) {
    const html = email.bodyHtml;
    if (html === null) return [];

    const reasons: string[] = [];
    if (BASE64_BLOB.test(html.replace(/data:[^;]+;base64,/g, ''))) {
      reasons.push('bloc encodé en base64 hors image');
    }
    if (ESCAPED_HTML.test(html)) reasons.push('balises échappées');
    if (reasons.length === 0) return [];

    return [
      makeFinding({
        ruleId: 'F5',
        category: 'f-evasion',
        surface: 'body',
        severity: 'medium',
        weight: 20,
        evidence: [
          { label: 'Procédés relevés', value: reasons.join(' · ') },
          {
            label: 'Ce que cela implique',
            value: 'une partie du message n’est lisible qu’après reconstruction par le navigateur',
          },
        ],
      }),
    ];
  },
};
