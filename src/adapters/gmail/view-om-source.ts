import { unwrapViewOm } from '../../core/message-source/unwrap-view-om';
import { MessageAccessError } from '../../types/message-source';
import type { MessageSource, RawMessage } from '../../types/message-source';
import { findOpenMessage } from './dom-probe';
import { resolveIk } from './ik';
import { readCached, throttle, writeCached } from './raw-cache';

/**
 * Option A — requête same-origin vers « Afficher l'original ».
 *
 * Aucun OAuth, aucun scope, donc ni vérification Google ni évaluation CASA. En contrepartie,
 * l'endpoint n'est pas documenté : il peut disparaître sans préavis. L'échec est donc toujours
 * explicite, jamais dégradé en silence.
 */
export const VIEW_OM_SOURCE_ID = 'gmail-view-om';

function buildUrl(accountIndex: string, ik: string, permMsgId: string): string {
  const params = new URLSearchParams({ ui: '2', ik, view: 'om', permmsgid: permMsgId });
  return `https://mail.google.com/mail/u/${accountIndex}/?${params.toString()}`;
}

export function createViewOmSource(): MessageSource {
  return {
    id: VIEW_OM_SOURCE_ID,

    async isAvailable() {
      return location.hostname === 'mail.google.com' && findOpenMessage() !== null;
    },

    async getRaw(): Promise<RawMessage> {
      const target = findOpenMessage();
      if (!target) {
        throw new MessageAccessError('no-message-open', 'Aucun message ouvert dans la vue Gmail.');
      }

      const cached = await readCached(target.permMsgId);
      if (cached) {
        return {
          raw: cached,
          sourceId: VIEW_OM_SOURCE_ID,
          messageKey: target.permMsgId,
          fetchedAt: Date.now(),
        };
      }

      const ik = await resolveIk();
      if (!ik) {
        throw new MessageAccessError(
          'identifiers-unavailable',
          "Jeton « ik » introuvable : ni le monde page ni le source de la page ne l'exposent.",
        );
      }

      await throttle();

      let response: Response;
      try {
        response = await fetch(buildUrl(target.accountIndex, ik, target.permMsgId), {
          credentials: 'same-origin',
          redirect: 'follow',
        });
      } catch (cause) {
        throw new MessageAccessError('request-failed', 'La requête « view=om » a échoué.', cause);
      }

      if (!response.ok) {
        throw new MessageAccessError(
          'request-failed',
          `La requête « view=om » a répondu ${response.status}.`,
        );
      }

      const raw = unwrapViewOm(await response.text());
      if (!raw) {
        throw new MessageAccessError(
          'unexpected-response',
          "La réponse « view=om » ne contient pas de message RFC 822 reconnaissable.",
        );
      }

      await writeCached(target.permMsgId, raw);
      return {
        raw,
        sourceId: VIEW_OM_SOURCE_ID,
        messageKey: target.permMsgId,
        fetchedAt: Date.now(),
      };
    },
  };
}
