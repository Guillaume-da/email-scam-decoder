import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/sandbox';
import { binaryStringToBytes } from '../../core/parsing/bytes';
import { parseEmail } from '../../core/parsing/parse-email';
import type { AnalyzeRequest, AnalyzeResponse, ParseSummary } from '../../types/messages';
import type { ParsedEmail } from '../../types/parsed-email';

/**
 * Service worker — parsing, et à partir de la phase 2, moteur de règles.
 *
 * Il est ici et pas dans le content script pour deux raisons : `postal-mime` pèse 293 ko, que le
 * §Stack interdit d'injecter, et le moteur n'a besoin ni du DOM ni de l'origine Gmail. Le content
 * script se limite à récupérer le brut et à afficher. Voir ADR 004, décision 2.
 *
 * Aucun appel réseau n'est fait ici, ni ailleurs : l'analyse est entièrement locale (§2.1).
 */

function summarize(email: ParsedEmail, parseMs: number): ParseSummary {
  return {
    subject: email.subject,
    fromDisplay: email.from?.display ?? null,
    fromAddress: email.from?.address ?? null,
    fromDomain: email.from?.domain ?? null,
    replyToDomains: email.replyTo.map((address) => address.domain),
    auth: {
      spf: email.auth.spf.verdict,
      dkim: email.auth.dkim.verdict,
      dkimDomain: email.auth.dkim.domain,
      dmarc: email.auth.dmarc.verdict,
      arcCount: email.auth.arc.length,
    },
    counts: {
      headers: email.headers.length,
      received: email.received.length,
      links: email.links.length,
      hiddenLinks: email.links.filter((link) => !link.isVisible).length,
      attachments: email.attachments.length,
      images: email.images.length,
    },
    parseMs,
  };
}

async function handleAnalyze(request: AnalyzeRequest): Promise<AnalyzeResponse> {
  const startedAt = performance.now();
  try {
    const email = await parseEmail(binaryStringToBytes(request.rawBinary));
    return {
      type: 'parsed',
      messageKey: request.messageKey,
      summary: summarize(email, Math.round(performance.now() - startedAt)),
    };
  } catch (cause) {
    // Un message malformé ne doit pas faire taire l'extension : l'échec est nommé et remonté,
    // jamais transformé en « aucun signal détecté » (§2.2).
    return {
      type: 'parse-error',
      messageKey: request.messageKey,
      message: cause instanceof Error ? cause.message : String(cause),
    };
  }
}

export default defineBackground(() => {
  browser.runtime.onMessage.addListener(
    (message: unknown, _sender: unknown, sendResponse: (response: AnalyzeResponse) => void) => {
      const request = message as Partial<AnalyzeRequest> | null;
      if (request?.type === 'analyze') {
        void handleAnalyze(request as AnalyzeRequest).then(sendResponse);
      }
      // Toujours `true` : la réponse est asynchrone, et le canal doit rester ouvert le temps du
      // parsing. Un `false` le refermerait avant que `sendResponse` ne soit appelé.
      return true;
    },
  );
});
