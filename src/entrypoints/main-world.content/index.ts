import { defineContentScript } from 'wxt/sandbox';
import { IK_REQUEST, IK_RESPONSE } from '../../adapters/gmail/ik';

/**
 * Pont vers le monde page.
 *
 * Ce script est le seul du projet à s'exécuter dans le monde de la page. Sa raison d'être tient en
 * une ligne : `window.GLOBALS` n'existe pas dans le monde isolé. Il ne lit rien d'autre, ne touche
 * à aucun contenu de message, et ne répond qu'aux requêtes venant de cette même origine.
 */

const IK_SHAPE = /^[0-9a-f]{6,32}$/i;

/** Position historique de `ik` dans `GLOBALS`, avec repli par balayage. */
function readIk(): string | null {
  const globals = (window as unknown as { GLOBALS?: unknown[] }).GLOBALS;
  if (!Array.isArray(globals)) return null;

  const atNine = globals[9];
  if (typeof atNine === 'string' && IK_SHAPE.test(atNine)) return atNine;

  for (const value of globals) {
    if (typeof value === 'string' && /^[0-9a-f]{10,32}$/i.test(value)) return value;
  }
  return null;
}

export default defineContentScript({
  matches: ['https://mail.google.com/*'],
  world: 'MAIN',
  runAt: 'document_start',

  main() {
    // Témoin d'injection, en développement seulement. Ce script emprunte un chemin différent du
    // script isolé : s'il parle et que l'autre se tait, l'injection fonctionne et c'est le script
    // isolé qui échoue.
    //
    // Il se tait en production parce qu'il est le seul du projet à écrire dans la console de Gmail
    // elle-même, où n'importe quel script de la page le lit. Annoncer sa présence n'apprend rien à
    // l'utilisateur et renseigne tout le monde. Le script isolé, lui, parle toujours : c'est celui
    // que la page d'aide demande de consulter.
    if (import.meta.env.DEV) {
      console.info('[décodeur:page] pont monde page actif');
    }

    window.addEventListener('message', (event) => {
      if (event.source !== window) return;
      if ((event.data as { type?: string } | null)?.type !== IK_REQUEST) return;
      window.postMessage({ type: IK_RESPONSE, ik: readIk() }, location.origin);
    });
  },
});
