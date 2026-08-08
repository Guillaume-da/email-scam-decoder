import type { Rule } from '../../../types/rule';
import { makeFinding } from '../make-finding';

/**
 * Les images intégrées, charge utile comprise.
 *
 * Retirer le seul préfixe `data:…;base64,` ne sert à rien : ce qui ressemble à un bloc obfusqué,
 * c'est la charge utile qui suit, et elle resterait dans le texte analysé. Toute newsletter à
 * image intégrée serait alors signalée comme « bloc encodé hors image » — l'inverse exact de ce
 * que la règle cherche.
 */
const DATA_URI = /data:[^;,]*;base64,[A-Za-z0-9+/=\s]+/g;

/**
 * Les URL, jetons compris.
 *
 * Une adresse de suivi porte des jetons opaques de plusieurs centaines de caractères : le
 * raccourcisseur de Google en aligne plus de cinq cents sans un seul séparateur. Cherchés dans le HTML
 * brut, ils ont exactement la forme d'un bloc encodé — et une notification Google Maps se voyait
 * ainsi reprocher de « cacher du contenu au filtre ». Une URL n'est pas un bloc obfusqué : c'est
 * une adresse, que les règles de la catégorie C examinent pour ce qu'elle est.
 */
const URLS = /https?:\/\/[^\s"'<>)]+/g;

/** Une longue suite base64 dans le HTML : du contenu soustrait à toute lecture. */
const BASE64_BLOB = /(?:[A-Za-z0-9+/]{80,}={0,2})/;

/**
 * Un chevron soustrait à l'analyseur : `%3C`, `<`, `&#60;`, `&#x3c;` — et leurs équivalents
 * fermants. Le balisage est reconstruit par le navigateur, jamais lu par le filtre.
 */
const ESCAPED_HTML = /(?:%3[CE]|\\u003[ce]|&#0*6[02];|&#x0*3[ce];)/i;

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
    if (BASE64_BLOB.test(html.replace(DATA_URI, '').replace(URLS, ''))) {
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
