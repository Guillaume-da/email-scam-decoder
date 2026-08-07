/**
 * Le thème réellement affiché par Gmail, mesuré et non supposé.
 *
 * La bannière suivait `prefers-color-scheme`, c'est-à-dire la préférence du **système**. Or Gmail a
 * son propre réglage de thème, indépendant : un système en clair avec un Gmail en sombre — cas
 * courant — donnait une bannière au fond clair posée dans une page sombre, dont le texte héritait
 * de la couleur claire environnante. Illisible, et signalé dès le premier essai réel.
 *
 * Gmail n'expose son thème ni en attribut ni en classe stable. Ce qu'il expose, en revanche, c'est
 * la couleur qu'il peint : il suffit de la lire. La luminance du fond tranche sans ambiguïté entre
 * les deux thèmes, et cette mesure ne dépend d'aucun nom de classe susceptible de changer.
 */

export type Theme = 'light' | 'dark';

/** Seuil de luminance perçue. Les thèmes Gmail se situent loin de part et d'autre. */
const DARK_BELOW = 0.5;

export function detectGmailTheme(root: Document = document): Theme {
  const background = opaqueBackgroundOf(root);
  if (background === null) return systemTheme();
  return background < DARK_BELOW ? 'dark' : 'light';
}

/**
 * Remonte jusqu'à trouver un fond réellement peint.
 *
 * Les conteneurs de Gmail sont souvent transparents : lire le premier venu rendrait
 * `rgba(0, 0, 0, 0)`, qu'on prendrait pour du noir — donc pour un thème sombre, sur une page
 * blanche.
 */
function opaqueBackgroundOf(root: Document): number | null {
  const candidates = [root.body, root.documentElement].filter(
    (element): element is HTMLElement => element !== null,
  );

  for (const element of candidates) {
    const luminance = luminanceOf(getComputedStyle(element).backgroundColor);
    if (luminance !== null) return luminance;
  }
  return null;
}

/** Luminance perçue d'une couleur CSS, ou `null` si elle est transparente ou illisible. */
export function luminanceOf(color: string): number | null {
  const match = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,/\s]+([\d.]+))?/i.exec(color);
  if (match === null) return null;

  const alpha = match[4] === undefined ? 1 : Number.parseFloat(match[4]);
  if (alpha < 0.5) return null;

  const [red, green, blue] = [match[1], match[2], match[3]].map((value) => Number(value) / 255);
  if (red === undefined || green === undefined || blue === undefined) return null;

  // Pondération ITU-R BT.601 : l'œil est bien plus sensible au vert qu'au bleu.
  return 0.299 * red + 0.587 * green + 0.114 * blue;
}

function systemTheme(): Theme {
  if (typeof matchMedia !== 'function') return 'light';
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
