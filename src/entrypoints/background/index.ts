import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/sandbox';
import { buildContext, learnFrom, loadContactBook } from '../../adapters/storage/contact-book';
import { loadPreferences } from '../../adapters/storage/preferences';
import { analyzeEmail } from '../../core/engine';
import { binaryStringToBytes } from '../../core/parsing/bytes';
import { parseEmail } from '../../core/parsing/parse-email';
import { parseAnalyzeRequest } from '../../core/messages/schema';
import type { ValidatedAnalyzeRequest } from '../../core/messages/schema';
import { EXPLANATIONS } from '../../core/knowledge/explanations';
import type { Explanation } from '../../core/knowledge/explanations';
import type { Locale } from '../../core/knowledge/locale';
import { LOCALES } from '../../core/knowledge/locale';
import { catalogEntry } from '../../core/rules/registry';
import type {
  AnalyzeRequest,
  AnalyzeResponse,
  AssessmentSummary,
  ParseSummary,
} from '../../types/messages';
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

/** Les deux versions d'une fiche, ou `null` si la règle n'en a pas — le glossaire en a le droit. */
function explanationsFor(ruleId: string): Readonly<Record<Locale, Explanation>> | null {
  const entries = LOCALES.map((locale) => [locale, EXPLANATIONS[locale][ruleId]] as const);
  if (entries.some(([, explanation]) => explanation === undefined)) return null;
  return Object.fromEntries(entries) as Record<Locale, Explanation>;
}

function summarizeAssessment(outcome: ReturnType<typeof analyzeEmail>): AssessmentSummary {
  return {
    level: outcome.level,
    excluded: outcome.excluded,
    limits: outcome.limits,
    score: outcome.score,
    hasCritical: outcome.hasCritical,
    byCategory: outcome.byCategory,
    findings: outcome.findings.map((finding) => ({
      ruleId: finding.ruleId,
      label: catalogEntry(finding.ruleId)?.label ?? { fr: finding.ruleId, en: finding.ruleId },
      // Les textes voyagent avec le signal : c'est ce qui garde les 76 ko du catalogue hors de la
      // page Gmail, où le §Stack les interdit. Voir ADR 010.
      explanation: explanationsFor(finding.ruleId),
      category: finding.category,
      surface: finding.surface,
      severity: finding.severity,
      isCritical: finding.isCritical === true,
      evidence: finding.evidence,
    })),
    failedRules: outcome.failedRules,
    analysisMs: outcome.analysisMs,
  };
}

async function handleAnalyze(request: ValidatedAnalyzeRequest): Promise<AnalyzeResponse> {
  const startedAt = performance.now();
  try {
    const email = await parseEmail(binaryStringToBytes(request.rawBinary));
    const parseMs = Math.round(performance.now() - startedAt);

    // On analyse **avant** d'apprendre : enregistrer l'expéditeur puis le juger rendrait `G1`
    // définitivement muette, tout message étant connu au moment où on l'évalue.
    const [book, preferences] = await Promise.all([loadContactBook(), loadPreferences()]);
    const outcome = analyzeEmail(email, await buildContext(email, book, preferences.exclusions));
    // Un message exclu n'a pas été analysé : l'admettre au carnet reviendrait à tirer une
    // conclusion de ce qu'on a précisément refusé d'examiner.
    //
    // Un fichier importé n'y entre pas non plus, pour une raison différente : il sert à examiner un
    // message suspect, et en apprendre l'expéditeur ferait taire `G1` sur l'attaque suivante
    // (ADR 019). Le carnet est lu dans les deux cas — le contexte reste juste — jamais écrit ici.
    if (!outcome.excluded && request.origin !== 'import') {
      void learnFrom(email, outcome.level, book).catch(() => {
        /* l'apprentissage est un confort, jamais un préalable à l'analyse */
      });
    }

    return {
      type: 'parsed',
      messageKey: request.messageKey,
      summary: summarize(email, parseMs),
      assessment: summarizeAssessment(outcome),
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
    (message: unknown, sender: unknown, sendResponse: (response: AnalyzeResponse) => void) => {
      // L'expéditeur d'abord. `runtime.onMessage` ne reçoit que les contextes de cette extension —
      // le manifeste ne déclare pas `externally_connectable` — mais le vérifier est plus court que
      // de le redémontrer à chaque relecture, et survivra à un manifeste qui changerait.
      const fromThisExtension = (sender as { id?: string } | null)?.id === browser.runtime.id;

      // Puis la forme. Le champ `origin` décide seul d'une écriture persistante dans le carnet de
      // contacts : il se valide, il ne se suppose pas. `handleAnalyze` ne voit plus que du validé.
      const request = fromThisExtension ? parseAnalyzeRequest(message) : null;
      if (request !== null) void handleAnalyze(request).then(sendResponse);

      // Toujours `true` : la réponse est asynchrone, et le canal doit rester ouvert le temps du
      // parsing. Un `false` le refermerait avant que `sendResponse` ne soit appelé.
      return true;
    },
  );
});
