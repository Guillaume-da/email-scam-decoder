import type { Finding } from '../../../types/finding';
import type { Rule } from '../../../types/rule';
import { findHiddenRanges, stripTags } from '../../parsing/links';
import { makeFinding } from '../make-finding';

/**
 * `F1` — du texte est masqué dans le HTML.
 *
 * `display:none`, `font-size:0`, une couleur identique au fond : le texte est présent pour les
 * machines et absent pour l'œil. Deux usages, tous deux hostiles — bourrer le message de mots
 * anodins pour diluer le score d'un filtre anti-spam, ou y cacher du contenu qu'un système en aval
 * interprétera.
 *
 * Limite assumée : la visibilité est déduite des styles en ligne et de l'imbrication des balises,
 * pas d'un rendu réel. Une classe CSS définie dans un bloc `<style>` échappe à la détection —
 * c'est documenté dans `parsing/links.ts` et reste à affiner.
 */
export const f1InvisibleText: Rule = {
  id: 'F1',
  category: 'f-evasion',
  weight: 32,
  defaultSeverity: 'medium',

  detect(email) {
    const html = email.bodyHtml;
    if (html === null) return [];

    const ranges = findHiddenRanges(html);
    if (ranges.length === 0) return [];

    const hidden = ranges
      .map(([start, end]) => stripTags(html.slice(start, end)))
      .filter((text) => text.length > 0);
    if (hidden.length === 0) return [];

    const total = hidden.reduce((sum, text) => sum + text.length, 0);

    const findings: Finding[] = [
      makeFinding({
        ruleId: 'F1',
        category: 'f-evasion',
        surface: 'body',
        severity: 'medium',
        weight: 32,
        evidence: [
          { label: 'Blocs masqués', value: `${hidden.length}` },
          { label: 'Caractères invisibles à l’écran', value: `${total}` },
          { label: 'Extrait du texte caché', value: truncate(hidden.join(' ')) },
        ],
      }),
    ];

    return findings;
  },
};

function truncate(text: string): string {
  return text.length <= 160 ? text : `${text.slice(0, 157)}…`;
}
