/**
 * Rasterise `assets/icon.svg` vers les quatre tailles attendues par le manifeste.
 *
 * Exécuté **à la main**, jamais par `wxt build` :
 *
 *   npm run build:icons
 *
 * Les PNG produits sont committés, pour la même raison que les données Unicode du §2.1 — la
 * construction de l'extension ne doit dépendre ni du réseau ni d'un binaire natif. `@resvg/resvg-js`
 * n'est donc nécessaire que pour redessiner l'icône.
 *
 * WXT découvre seul les icônes : tout `public/icon/<taille>.png` remplit la clé `icons` du
 * manifeste. Rien à déclarer dans `wxt.config.ts`.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';

const SOURCE = join(import.meta.dirname, '../assets/icon.svg');
const OUTPUT_DIR = join(import.meta.dirname, '../src/public/icon');

/**
 * 16 pour la barre d'outils, 32 pour Windows, 48 pour la page des extensions, 128 pour le Chrome
 * Web Store — c'est la seule taille que le store exige, et elle sert aussi d'icône de fiche.
 */
const SIZES = [16, 32, 48, 128] as const;

function main(): void {
  const svg = readFileSync(SOURCE, 'utf8');
  mkdirSync(OUTPUT_DIR, { recursive: true });

  for (const size of SIZES) {
    // Rendu depuis le SVG à chaque taille plutôt que par réduction du 128 : les aplats gardent des
    // bords nets là où un rééchantillonnage les aurait lavés, ce qui compte surtout à 16 px.
    const png = new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng();
    const target = join(OUTPUT_DIR, `${size}.png`);
    writeFileSync(target, png);
    console.log(`écrit ${target} · ${png.byteLength} octets`);
  }
}

main();
