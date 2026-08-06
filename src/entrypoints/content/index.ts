import { defineContentScript } from 'wxt/sandbox';
import { findOpenMessage } from '../../adapters/gmail/dom-probe';
import { createViewOmSource } from '../../adapters/gmail/view-om-source';
import { MessageAccessError } from '../../types/message-source';

/**
 * Phase 0 — spike d'accès au message brut.
 *
 * Livrable unique : sur un message Gmail ouvert, logger le RFC 822 complet. Aucune analyse, aucune
 * règle, aucune interface. Voir docs/adr/001-acces-message.md.
 */

const LOG = '[décodeur]';
const source = createViewOmSource();

let lastKey: string | null = null;

async function probe(): Promise<void> {
  const target = findOpenMessage();
  if (!target || target.permMsgId === lastKey) return;
  lastKey = target.permMsgId;

  const startedAt = performance.now();
  try {
    const message = await source.getRaw();
    const elapsed = Math.round(performance.now() - startedAt);

    // Le budget d'analyse est de 150 ms (§9). La récupération du brut s'impute dessus.
    console.info(
      `${LOG} brut récupéré · ${message.raw.length} octets · ${elapsed} ms · source ${message.sourceId}`,
    );
    console.info(`${LOG} en-têtes :\n${message.raw.split(/\r?\n\r?\n/, 1)[0]}`);
    console.debug(`${LOG} message complet :\n${message.raw}`);
  } catch (error) {
    // Échec explicite, jamais muet : sans en-têtes, on ne dit rien du message (§2.2).
    if (error instanceof MessageAccessError) {
      console.warn(`${LOG} en-têtes indisponibles (${error.reason}) : ${error.message}`);
      lastKey = null; // on réessaiera au prochain changement de vue
    } else {
      throw error;
    }
  }
}

export default defineContentScript({
  matches: ['https://mail.google.com/*'],
  runAt: 'document_idle',

  main() {
    void probe();

    // Gmail est une application monopage : l'ouverture d'un message ne recharge rien.
    window.addEventListener('hashchange', () => {
      lastKey = null;
      void probe();
    });

    let pending: ReturnType<typeof setTimeout> | undefined;
    new MutationObserver(() => {
      clearTimeout(pending);
      pending = setTimeout(() => void probe(), 250);
    }).observe(document.body, { childList: true, subtree: true });
  },
});
