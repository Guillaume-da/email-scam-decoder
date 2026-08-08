import { unwrapViewOm } from '../../core/message-source/unwrap-view-om';
import { binaryStringToBytes, bytesToBinaryString } from '../../core/parsing/bytes';
import { MessageAccessError } from '../../types/message-source';
import type { MessageSource, RawMessage } from '../../types/message-source';
import { findOpenMessage } from './dom-probe';
import { forgetIk, resolveIk } from './ik';
import { cacheKey, readCached, throttle, writeCached } from './raw-cache';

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

      // Une seule clé pour le cache et pour l'identité du message côté interface : deux formes
      // finiraient par diverger, et c'est précisément une confusion de clés que l'on corrige ici.
      const key = cacheKey(target.accountIndex, target.permMsgId);

      const timings: Record<string, number> = {};
      const clock = () => {
        const start = performance.now();
        return (step: string) => {
          timings[step] = Math.round(performance.now() - start);
        };
      };

      let stop = clock();
      const cached = await readCached(key);
      stop('cache');
      if (cached !== null) {
        return {
          raw: binaryStringToBytes(cached),
          sourceId: VIEW_OM_SOURCE_ID,
          messageKey: key,
          fetchedAt: Date.now(),
          timings,
        };
      }

      stop = clock();
      const ik = await resolveIk();
      stop('ik');
      if (!ik) {
        throw new MessageAccessError(
          'identifiers-unavailable',
          "Jeton « ik » introuvable : ni le monde page ni le source de la page ne l'exposent.",
        );
      }

      stop = clock();
      await throttle();
      stop('throttle');

      stop = clock();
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
        // Un rejet peut venir d'un `ik` renouvelé : on l'oublie pour que le prochain essai
        // le redemande au lieu de rejouer indéfiniment un jeton périmé.
        forgetIk();
        throw new MessageAccessError(
          'request-failed',
          `La requête « view=om » a répondu ${response.status}.`,
        );
      }

      // Lu en octets, jamais en texte : `response.text()` décoderait en UTF-8 et détruirait
      // définitivement un corps `8bit` en ISO-8859-1 ou windows-1252. Voir core/parsing/bytes.ts.
      const body = bytesToBinaryString(await response.arrayBuffer());
      stop('fetch');

      stop = clock();
      const raw = unwrapViewOm(body);
      stop('unwrap');
      if (raw === null) {
        throw new MessageAccessError(
          'unexpected-response',
          "La réponse « view=om » ne contient pas de message RFC 822 reconnaissable.",
        );
      }

      // Écriture non attendue : le brut est déjà en mémoire et déjà prêt à être retourné.
      void writeCached(key, raw).catch((cause: unknown) => {
        console.warn('[décodeur] échec de mise en cache du brut', cause);
      });

      return {
        raw: binaryStringToBytes(raw),
        sourceId: VIEW_OM_SOURCE_ID,
        messageKey: key,
        fetchedAt: Date.now(),
        timings,
      };
    },
  };
}
