import type { Rule } from '../../../types/rule';
import { makeFinding } from '../make-finding';

/** En dessous, il n'y a rien à analyser lexicalement. */
const MIN_TEXT_LENGTH = 20;

/**
 * `F4` — message entièrement composé d'images.
 *
 * Aucun texte à analyser : les règles de la catégorie E n'ont rien à lire, les filtres anti-spam non
 * plus. Tout le contenu est dans une image cliquable qui occupe la largeur du message, et c'est
 * précisément le but.
 *
 * Signal d'évasion, pas de fraude : de vraies campagnes marketing font la même chose par paresse
 * de gabarit. Poids modéré en conséquence.
 */
export const f4ImageOnly: Rule = {
  id: 'F4',
  category: 'f-evasion',
  weight: 32,
  defaultSeverity: 'low',

  detect(email) {
    if (email.images.length === 0) return [];

    const textLength = email.bodyText.replace(/\s+/g, ' ').trim().length;
    if (textLength >= MIN_TEXT_LENGTH) return [];

    return [
      makeFinding({
        ruleId: 'F4',
        category: 'f-evasion',
        surface: 'body',
        severity: 'low',
        weight: 32,
        evidence: [
          { label: 'Texte analysable', value: `${textLength} caractères` },
          { label: 'Images', value: `${email.images.length}` },
          {
            label: 'Ce que cela implique',
            value: 'le contenu est dans les images : rien ne peut être vérifié par le texte',
          },
        ],
      }),
    ];
  },
};
