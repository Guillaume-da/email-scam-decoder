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

    // Un préheader n'est pas une évasion de filtre : c'est le texte d'aperçu de la boîte de
    // réception, masqué à dessein dans le corps. Quasi tout courrier de notification en porte un.
    if (isPreheader(html, ranges, hidden)) return [];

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

/**
 * Le bloc masqué est-il le texte d'aperçu de la boîte de réception ?
 *
 * Faux positif remonté sur une notification Google Maps : deux blocs masqués, 827 caractères
 * invisibles, et un texte parfaitement anodin — « 2 personnes ont réagi à votre avis ». C'est un
 * **préheader** : la phrase que les messageries affichent sous l'objet dans la liste, cachée dans
 * le corps pour ne pas apparaître deux fois, généralement suivie d'un bourrage de caractères de
 * largeur nulle qui empêche le reste du message d'y être aspiré. Le procédé est universel dans le
 * courrier de notification, et le signaler revenait à signaler tout le monde.
 *
 * Trois conditions, toutes nécessaires :
 *
 * 1. **rien de visible avant.** Un préheader ouvre le message ; le bourrage de filtre s'intercale
 *    au milieu, après du texte lisible — c'est ce qui sépare les deux usages ;
 * 2. **deux blocs au plus** — la phrase, et le bourrage qui la suit ;
 * 3. **texte utile court.** Les caractères invisibles ne sont pas comptés : ils font le volume sans
 *    porter de sens, et c'est précisément ce qui gonflait le total à 827.
 *
 * Limite assumée : un bourrage court, placé en tout début de corps, passe désormais sous ce seuil.
 * Le compromis est délibéré — un signal qui se déclenche sur chaque notification n'est plus lu.
 */
const PADDING = /[​-‍⁠﻿ \s]+/g;
const MAX_PREHEADER_BLOCKS = 2;
const MAX_PREHEADER_CHARS = 400;

function isPreheader(
  html: string,
  ranges: ReadonlyArray<readonly [number, number]>,
  hidden: readonly string[],
): boolean {
  if (hidden.length > MAX_PREHEADER_BLOCKS) return false;

  const firstStart = ranges[0]?.[0];
  if (firstStart === undefined) return false;
  if (stripTags(html.slice(0, firstStart)).trim().length > 0) return false;

  const meaningful = hidden.join(' ').replace(PADDING, ' ').trim();
  return meaningful.length <= MAX_PREHEADER_CHARS;
}

function truncate(text: string): string {
  return text.length <= 160 ? text : `${text.slice(0, 157)}…`;
}
