import { defineContentScript } from 'wxt/sandbox';
import { startUi } from './mount';

/**
 * Point d'entrée du content script.
 *
 * Volontairement sans JSX : l'importateur d'entrypoints de WXT 0.19 ne sait pas transformer un
 * fichier `.tsx` en position de point d'entrée, et le module officiel qui le lui apprendrait exige
 * Vite 6. Tout le montage React vit donc dans `mount.tsx`, importé d'ici — ce qui a aussi le mérite
 * de garder ce fichier réduit à sa déclaration.
 */
export default defineContentScript({
  matches: ['https://mail.google.com/*'],
  runAt: 'document_idle',
  cssInjectionMode: 'ui',
  main: startUi,
});
