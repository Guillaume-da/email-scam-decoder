import { describe, expect, it } from 'vitest';
import { extractLinks, findHiddenRanges, stripTags } from '../src/core/parsing/links';
import { parseEmail } from '../src/core/parsing/parse-email';

/**
 * Le coût du **parsing** face à un message écrit pour lui nuire.
 *
 * `performance.test.ts` mesure `analyzeEmail` et le fait sur un message déjà parsé : le budget du §9
 * y est tenu par `withinLimits`, qui borne le corps à `MAX_ANALYZED_CHARS` avant que les règles ne
 * le voient. Le parsing, lui, s'exécute **avant** cette borne et sur le message entier. Rien ne le
 * mesurait, et trois balayages y croissaient au carré :
 *
 *   - la recherche de la fermeture d'un élément masqué relançait un scan jusqu'à la fin du document
 *     pour chaque élément masqué non fermé ;
 *   - le motif des ancres, non gourmand, rebalayait tout le document depuis chaque `<a>` sans
 *     fermeture ;
 *   - `stripTags` faisait de même pour un commentaire ou un `<script>` jamais fermés.
 *
 * Mesuré avant correction sur 1 Mo de corps : 53 s pour des `<div style="display:none">` imbriqués,
 * 7 s pour des ancres ouvertes, 265 s pour des commentaires ouverts. Le moteur tourne dans le
 * service worker, qui est mono-thread : pendant ce temps l'extension est morte pour tous les
 * onglets, et le brut étant mis en cache, chaque réouverture du message rejoue le blocage.
 *
 * Un expéditeur choisit le corps de son message. C'est donc un déni de service à distance, et
 * `SECURITY.md` le range explicitement parmi les vulnérabilités.
 *
 * Ce que ces tests défendent n'est pas une durée — elle dépend de la machine — mais la **forme de la
 * courbe** : quadruple l'entrée, le coût ne doit pas être multiplié par seize.
 */

const HEADERS = [
  'Delivered-To: guillaume.dubois@nova-industrie.fr',
  'From: "Lettre" <envoi@exemple-envoi.test>',
  'To: Guillaume Dubois <guillaume.dubois@nova-industrie.fr>',
  'Subject: Mesure de charge hostile',
  'Message-ID: <hostile@exemple-envoi.test>',
  'MIME-Version: 1.0',
  'Content-Type: text/html; charset="utf-8"',
];

function synthetic(body: string): ArrayBuffer {
  const raw = `${HEADERS.join('\r\n')}\r\n\r\n${body}`;
  return new TextEncoder().encode(raw).buffer as ArrayBuffer;
}

/** Un corps HTML d'environ `kilobytes` ko, composé du motif hostile répété. */
function flood(pattern: string, kilobytes: number): string {
  return pattern.repeat(Math.ceil((kilobytes * 1024) / pattern.length));
}

/**
 * Plafond volontairement large.
 *
 * Il ne mesure pas une performance, il casse net si la croissance quadratique revient : à 1 Mo, les
 * trois cas ci-dessous coûtaient de sept à deux cent soixante-cinq secondes.
 */
const CEILING_MS = 2000;

/** Les motifs, tous à 1 Mo — la taille d'un gabarit de courrier commercial un peu lourd. */
const HOSTILE: Array<[string, string]> = [
  ['éléments masqués jamais fermés', '<div style="display:none">'],
  ['ancres jamais fermées', '<a href="https://exemple.test/x">'],
  ['commentaires jamais fermés', '<!--x'],
  ['blocs <script> jamais fermés', '<script>x'],
  ['éléments masqués fermés, en masse', '<div style="display:none">x</div>'],
];

describe('parsing — messages écrits pour nuire', () => {
  it.each(HOSTILE)('%s : 1 Mo reste sous le plafond', async (_name, pattern) => {
    const startedAt = performance.now();
    await parseEmail(synthetic(flood(pattern, 1024)));
    expect(performance.now() - startedAt).toBeLessThan(CEILING_MS);
  });

  it.each(HOSTILE)('%s : le coût ne croît pas au carré', async (_name, pattern) => {
    // Trois passes, la meilleure retenue : la première paie la compilation à chaud.
    const cost = async (kilobytes: number): Promise<number> => {
      const raw = synthetic(flood(pattern, kilobytes));
      let best = Number.POSITIVE_INFINITY;
      for (let pass = 0; pass < 3; pass += 1) {
        const startedAt = performance.now();
        await parseEmail(raw);
        best = Math.min(best, performance.now() - startedAt);
      }
      return best;
    };

    // Quatre fois l'entrée. Linéaire : ×4. Quadratique : ×16. Le seuil tranche entre les deux, en
    // laissant de la marge pour le bruit de mesure sur les petites durées.
    const small = await cost(128);
    const large = await cost(512);
    expect(large).toBeLessThan(Math.max(small, 1) * 8);
  });
});

/**
 * Les correctifs sont des réécritures de balayage : ils doivent rendre exactement ce que rendaient
 * les expressions régulières qu'ils remplacent. Ces cas fixent les frontières que la réécriture
 * aurait pu déplacer sans qu'aucun test existant ne s'en aperçoive.
 */
describe('parsing — la réécriture ne change aucun verdict', () => {
  it('ferme un élément masqué sur sa propre fermeture, imbrication comprise', () => {
    const html = '<div style="display:none">a<div>b</div>c</div><p>Visible</p>';
    const [range] = findHiddenRanges(html);
    expect(html.slice(range?.[0], range?.[1])).toBe('<div style="display:none">a<div>b</div>c</div>');
  });

  it('étend jusqu’à la fin un élément masqué jamais fermé', () => {
    const html = '<div style="display:none">a<p>b</p>';
    expect(findHiddenRanges(html)[0]?.[1]).toBe(html.length);
  });

  it('ignore une fermeture orpheline qui précède l’élément masqué', () => {
    const html = '</div><div style="display:none">a</div><p>Visible</p>';
    const [range] = findHiddenRanges(html);
    expect(html.slice(range?.[0], range?.[1])).toBe('<div style="display:none">a</div>');
  });

  it('retient la première fermeture d’ancre, pas la dernière', () => {
    // Le motif d'origine n'était pas gourmand : `<a x><a y></a>` donnait un seul lien, celui de
    // `x`, et `y` était consommé avec le contenu.
    const links = extractLinks('<a href="https://x.test/"><a href="https://y.test/">t</a>', '');
    expect(links.map((link) => link.href)).toEqual(['https://x.test/']);
  });

  it('abandonne les ancres qui n’ont plus aucune fermeture après elles', () => {
    const links = extractLinks('<a href="https://x.test/">t</a><a href="https://y.test/">t', '');
    expect(links.map((link) => link.href)).toEqual(['https://x.test/']);
  });

  it('laisse intact un commentaire jamais fermé', () => {
    // Sans `-->`, ce n'est pas un commentaire : le motif d'origine n'y voyait aucune
    // correspondance, il la cherchait seulement depuis chaque position. Le texte reste tel quel,
    // faute de `>` pour que le retrait des balises l'emporte.
    expect(stripTags('<p>Bonjour</p><!--jamais ferme')).toBe('Bonjour<!--jamais ferme');
    expect(stripTags('<!--jamais ferme')).toBe('<!--jamais ferme');
  });

  it('retire un <style> fermé même quand un <script> ouvert le précède', () => {
    // Le motif d'origine échouait sur `<script>`, avançait d'un caractère, puis retrouvait
    // `<style>` et le retirait. La réécriture doit faire de même.
    expect(stripTags('<script>a<style>.x{}</style><p>Texte</p>')).toBe('aTexte');
  });

  it('respecte la casse des balises comme le faisait le drapeau `i`', () => {
    expect(stripTags('<SCRIPT>a</script><p>Texte</p>')).toBe('Texte');
    expect(findHiddenRanges('<DIV style="display:none">a</DIV>b')[0]?.[1]).toBe(33);
  });
});
