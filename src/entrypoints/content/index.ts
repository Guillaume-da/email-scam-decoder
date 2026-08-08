import { defineContentScript } from 'wxt/sandbox';
import { startUi } from './mount';

/**
 * Point d'entrée du content script.
 *
 * Volontairement sans JSX : l'importateur d'entrypoints de WXT 0.19 ne sait pas transformer un
 * fichier `.tsx` en position de point d'entrée, et le module officiel qui le lui apprendrait exige
 * Vite 6. Tout le montage React vit donc dans `mount.tsx`, importé d'ici — ce qui a aussi le mérite
 * de garder ce fichier réduit à sa déclaration.
 *
 * `matches` reste écrit en toutes lettres : WXT le lit au build pour composer le manifeste, il ne
 * peut donc pas être dérivé du registre des adaptateurs, qui n'existe qu'à l'exécution. Les deux
 * listes doivent être tenues d'accord à la main — c'est précisément ce que le garde-fou de
 * `startUi` signale si elles divergent.
 */
export default defineContentScript({
  matches: ['https://mail.google.com/*'],
  runAt: 'document_idle',
  cssInjectionMode: 'ui',
  main: startUi,
});
