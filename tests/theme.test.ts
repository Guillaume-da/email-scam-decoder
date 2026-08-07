import { describe, expect, it } from 'vitest';
import { detectGmailTheme, luminanceOf } from '../src/adapters/gmail/theme';

/**
 * Le thème de la bannière, mesuré sur Gmail et non sur le système.
 *
 * Signalé au premier essai réel : un système en clair avec un Gmail en sombre donnait une bannière
 * claire dont le texte, hérité de la page, restait clair. Aucun test ne pouvait le voir — le rendu
 * en chaîne ne calcule pas de couleurs. Celui-ci teste la seule partie qui décide : la mesure.
 */

/** Un document factice réduit à ce que la détection interroge. */
function fakeDocument(bodyColor: string, rootColor = 'rgba(0, 0, 0, 0)'): Document {
  const body = { tag: 'body' };
  const documentElement = { tag: 'html' };

  const styles = new Map<unknown, string>([
    [body, bodyColor],
    [documentElement, rootColor],
  ]);

  // `getComputedStyle` est global : la détection l'appelle sans le recevoir en paramètre.
  (globalThis as { getComputedStyle?: unknown }).getComputedStyle = (element: unknown) => ({
    backgroundColor: styles.get(element) ?? 'rgba(0, 0, 0, 0)',
  });

  return { body, documentElement } as unknown as Document;
}

describe('luminance', () => {
  it('lit les formes rgb et rgba', () => {
    expect(luminanceOf('rgb(255, 255, 255)')).toBeCloseTo(1);
    expect(luminanceOf('rgb(0, 0, 0)')).toBeCloseTo(0);
    expect(luminanceOf('rgba(32, 33, 36, 1)')).toBeLessThan(0.5);
  });

  it('ignore une couleur transparente plutôt que de la prendre pour du noir', () => {
    // Les conteneurs de Gmail sont souvent transparents : lire `rgba(0,0,0,0)` comme du noir
    // ferait passer une page blanche pour un thème sombre.
    expect(luminanceOf('rgba(0, 0, 0, 0)')).toBeNull();
    expect(luminanceOf('transparent')).toBeNull();
  });
});

describe('détection du thème Gmail', () => {
  it('reconnaît le thème clair', () => {
    expect(detectGmailTheme(fakeDocument('rgb(255, 255, 255)'))).toBe('light');
  });

  it('reconnaît le thème sombre', () => {
    // `#202124`, le fond du thème sombre de Gmail.
    expect(detectGmailTheme(fakeDocument('rgb(32, 33, 36)'))).toBe('dark');
  });

  it('remonte au document quand le corps est transparent', () => {
    expect(detectGmailTheme(fakeDocument('rgba(0, 0, 0, 0)', 'rgb(24, 24, 27)'))).toBe('dark');
  });
});
