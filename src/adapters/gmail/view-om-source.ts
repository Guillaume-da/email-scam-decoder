import { readCached, throttle, writeCached } from '../cache/raw-cache';
import { binaryStringToBytes, bytesToBinaryString } from '../../core/parsing/bytes';
import { MAX_RAW_BYTES, MessageAccessError } from '../../types/message-source';
import type { MessageSource, RawMessage } from '../../types/message-source';
import type { OpenMessage } from '../../types/webmail-adapter';
import type { GmailTarget } from './dom-probe';
import { GMAIL_HOST } from './dom-probe';
import { forgetIk, resolveIk } from './ik';
import { unwrapViewOm } from './unwrap-view-om';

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
  return `https://${GMAIL_HOST}/mail/u/${accountIndex}/?${params.toString()}`;
}

/**
 * Le message dépasse le plafond commun aux sources.
 *
 * Refusé, et **dit** : le §2.2 interdit de présenter en « aucun signal détecté » un message qu'on
 * n'a pas lu. L'interface affiche la même bannière que pour des en-têtes indisponibles, avec sa
 * propre phrase.
 */
function tooLarge(bytes: number): MessageAccessError {
  const megabytes = Math.round(MAX_RAW_BYTES / (1024 * 1024));
  return new MessageAccessError(
    'message-too-large',
    `Le message pèse ${Math.round(bytes / (1024 * 1024))} Mo, au-delà du plafond de ${megabytes} Mo.`,
  );
}

/**
 * La source reçoit le message désigné, elle ne le cherche plus elle-même.
 *
 * Auparavant elle relisait le DOM de son côté, après que le point de montage l'avait déjà lu : deux
 * lectures séparées par un `await`, dans une page que Gmail réécrit en continu. Rien ne garantissait
 * qu'elles voient le même message, et le §2.2 interdit d'attribuer à un message les preuves d'un
 * autre.
 */
export function createViewOmSource(message: OpenMessage<GmailTarget>): MessageSource {
  const target = message.locator;
  // Une seule clé pour le cache et pour l'identité du message côté interface : deux formes
  // finiraient par diverger, et c'est précisément une confusion de clés que l'on corrige ici.
  const key = message.messageKey;

  return {
    id: VIEW_OM_SOURCE_ID,

    async isAvailable() {
      return location.hostname === GMAIL_HOST;
    },

    async getRaw(): Promise<RawMessage> {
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

      // Annoncée avant d'être lue, quand Gmail l'annonce : refuser sur l'en-tête évite de charger
      // en mémoire ce qu'on a déjà décidé de ne pas analyser.
      const announced = Number(response.headers.get('content-length'));
      if (Number.isFinite(announced) && announced > MAX_RAW_BYTES) {
        throw tooLarge(announced);
      }

      // Lu en octets, jamais en texte : `response.text()` décoderait en UTF-8 et détruirait
      // définitivement un corps `8bit` en ISO-8859-1 ou windows-1252. Voir core/parsing/bytes.ts.
      const buffer = await response.arrayBuffer();
      // Et vérifiée après lecture : l'en-tête peut manquer, ou mentir.
      if (buffer.byteLength > MAX_RAW_BYTES) throw tooLarge(buffer.byteLength);

      const body = bytesToBinaryString(buffer);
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
