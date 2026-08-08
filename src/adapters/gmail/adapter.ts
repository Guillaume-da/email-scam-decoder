/**
 * L'adaptateur Gmail — tout ce que le projet sait de Gmail, réuni derrière un contrat.
 *
 * Ce fichier n'apporte aucune logique : il assemble la sonde DOM, la mesure de thème et la source
 * `view=om` en un objet que le point de montage peut utiliser sans jamais nommer Gmail. C'est la
 * condition posée au §5 de docs/PROJET.md pour qu'un second webmail soit ajoutable sans toucher au
 * reste.
 */

import { cacheKey } from '../cache/raw-cache';
import type { MessageSource } from '../../types/message-source';
import type {
  InterfaceSupport,
  NavigationChange,
  OpenMessage,
  ProbeReport,
  Theme,
  WebmailAdapter,
} from '../../types/webmail-adapter';
import type { GmailTarget } from './dom-probe';
import {
  GMAIL_HOST,
  detectInterface,
  findOpenMessageElement,
  looksLikeMessageView,
  probe,
  readAccountIndex,
  readPermMsgId,
} from './dom-probe';
import { detectGmailTheme } from './theme';
import { createViewOmSource } from './view-om-source';

export const GMAIL_ADAPTER_ID = 'gmail';

/**
 * Délai avant de réagir à une réécriture du DOM.
 *
 * Gmail mute son arbre en rafale ; réagir à chaque mutation reviendrait à relancer la recherche du
 * message des dizaines de fois par seconde, sur le fil principal de la page de l'utilisateur.
 */
const MUTATION_DEBOUNCE_MS = 250;

export const gmailAdapter: WebmailAdapter<GmailTarget> = {
  id: GMAIL_ADAPTER_ID,
  label: 'Gmail',

  rawActionLabel(locale: string): string {
    return locale === 'en' ? 'Show original' : 'Afficher l’original';
  },

  matches(loc: Location = location): boolean {
    return loc.hostname === GMAIL_HOST;
  },

  detectInterface(): InterfaceSupport {
    // Gmail sert aussi une version mobile et un HTML simplifié sous le même domaine ; les
    // sélecteurs de cet adaptateur ne valent que pour la version bureau.
    return detectInterface() === 'desktop' ? 'supported' : 'unsupported';
  },

  findOpenMessage(root: ParentNode = document): OpenMessage<GmailTarget> | null {
    const anchor = findOpenMessageElement(root);
    if (anchor === null) return null;

    const permMsgId = readPermMsgId(anchor);
    if (permMsgId === null) return null;

    const locator: GmailTarget = { permMsgId, accountIndex: readAccountIndex() };
    return {
      messageKey: cacheKey(GMAIL_ADAPTER_ID, locator.accountIndex, permMsgId),
      anchor,
      locator,
    };
  },

  detectTheme(): Theme {
    return detectGmailTheme();
  },

  /**
   * Deux signaux, deux sens.
   *
   * `hashchange` dit qu'on est passé à une autre vue — un autre message, donc. La réécriture du DOM
   * ne dit rien de tel : elle signale seulement que ce qui était monté a pu être emporté, ce que le
   * point de montage vérifie de son côté.
   */
  watchNavigation(onChange: (reason: NavigationChange) => void): () => void {
    const onHashChange = (): void => onChange('navigation');
    window.addEventListener('hashchange', onHashChange);

    let pending: ReturnType<typeof setTimeout> | undefined;
    const observer = new MutationObserver(() => {
      clearTimeout(pending);
      pending = setTimeout(() => onChange('mutation'), MUTATION_DEBOUNCE_MS);
    });
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      window.removeEventListener('hashchange', onHashChange);
      clearTimeout(pending);
      observer.disconnect();
    };
  },

  createSource(message: OpenMessage<GmailTarget>): MessageSource {
    return createViewOmSource(message);
  },

  probe(root: ParentNode = document): ProbeReport {
    return probe(root);
  },

  looksLikeMessageView(): boolean {
    return looksLikeMessageView();
  },
};
