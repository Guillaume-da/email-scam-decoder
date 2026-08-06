import { browser } from 'wxt/browser';
import { defineContentScript } from 'wxt/sandbox';
import { detectInterface, findOpenMessage } from '../../adapters/gmail/dom-probe';
import { warmUp } from '../../adapters/gmail/raw-cache';
import { bytesToBinaryString, previewHeaders } from '../../core/parsing/bytes';
import type { AnalyzeRequest, AnalyzeResponse } from '../../types/messages';
import type { RawMessage } from '../../types/message-source';
import { createViewOmSource } from '../../adapters/gmail/view-om-source';
import { MessageAccessError } from '../../types/message-source';

/**
 * Phase 0 — spike d'accès au message brut.
 *
 * Livrable unique : sur un message Gmail ouvert, logger le RFC 822 complet. Aucune analyse, aucune
 * règle, aucune interface. Voir docs/adr/001-acces-message.md.
 */

const LOG = '[décodeur]';

/**
 * Lecture brutale du sujet, pour le diagnostic uniquement.
 *
 * Le vrai décodage — RFC 2047, dépliage des en-têtes, jeu de caractères — est l'affaire de la
 * phase 1. Ici il s'agit seulement de vérifier qu'on a récupéré le message affiché à l'écran et
 * pas un autre du même fil : un sujet encodé reste reconnaissable pour cet usage.
 */
function peekSubject(headers: string): string {
  const unfolded = headers.replace(/\r?\n[ \t]+/g, ' ');
  return /^subject:[ \t]*(.*)$/im.exec(unfolded)?.[1]?.trim() ?? '(sans sujet)';
}
const source = createViewOmSource();

let lastKey: string | null = null;
let lastMissLoggedAt = 0;

/**
 * Diagnostic de l'absence de message.
 *
 * Sortir en silence quand rien n'est trouvé rend le spike indébogable : on ne distingue pas « pas
 * de message ouvert » de « content script non injecté ». Le compte d'éléments candidats tranche —
 * zéro candidat signale un sélecteur DOM périmé, plusieurs candidats sans message déplié signale
 * une vue liste.
 */
function reportMiss(): void {
  if (Date.now() - lastMissLoggedAt < 3000) return;
  lastMissLoggedAt = Date.now();

  const ui = detectInterface();
  if (ui !== 'desktop') {
    console.warn(
      `${LOG} interface Gmail « ${ui} » non prise en charge (${location.pathname}). ` +
        'Les sélecteurs de cet adaptateur ne valent que pour la version bureau, sous /mail/u/N/.',
    );
    return;
  }

  const candidates = document.querySelectorAll('[data-message-id]');
  const expanded = document.querySelectorAll('.a3s');
  console.info(
    `${LOG} aucun message ouvert · ${candidates.length} élément(s) [data-message-id] · ` +
      `${expanded.length} corps (.a3s) · ${location.hash || '(pas de hash)'}`,
  );
}

/**
 * Envoie le brut au service worker et journalise ce qu'il en a tiré.
 *
 * Le content script ne parse rien : il n'embarque ni `postal-mime` ni le moteur, pour rester léger
 * (§Stack). Le brut voyage en chaîne binaire, `runtime.sendMessage` sérialisant en JSON.
 */
async function analyze(message: RawMessage): Promise<void> {
  const startedAt = performance.now();
  const response = (await browser.runtime.sendMessage({
    type: 'analyze',
    rawBinary: bytesToBinaryString(message.raw),
    messageKey: message.messageKey,
  } satisfies AnalyzeRequest)) as AnalyzeResponse | undefined;

  const roundTrip = Math.round(performance.now() - startedAt);

  if (response === undefined) {
    console.warn(`${LOG} le service worker n'a pas répondu`);
    return;
  }
  if (response.type === 'parse-error') {
    console.warn(`${LOG} message illisible : ${response.message}`);
    return;
  }

  const { summary, assessment } = response;
  const critical = assessment.findings.filter((finding) => finding.isCritical).length;

  console.info(
    `${LOG} ${assessment.level.toUpperCase()} · score ${assessment.score} · ` +
      `${assessment.findings.length} signal(aux)${critical > 0 ? ` dont ${critical} critique(s)` : ''} · ` +
      `${roundTrip} ms (parsing ${summary.parseMs} ms, règles ${assessment.analysisMs} ms)`,
  );

  for (const finding of assessment.findings) {
    console.info(
      `${LOG}   ${finding.isCritical ? '⚠ ' : ''}${finding.ruleId} ${finding.label} [${finding.surface}]\n` +
        finding.evidence.map((item) => `        ${item.label} : ${item.value}`).join('\n'),
    );
  }

  if (assessment.findings.length === 0) {
    // Jamais « ce message est sûr » (§2.2).
    console.info(`${LOG}   aucun signal détecté — cela ne garantit pas la légitimité du message`);
  }
  if (assessment.failedRules.length > 0) {
    console.warn(`${LOG} règles en échec`, assessment.failedRules);
  }

  // Livrable de la phase 2 (§9) : sortie JSON complète, avant toute interface.
  console.debug(`${LOG} JSON`, JSON.stringify({ summary, assessment }, null, 2));
}

async function probe(): Promise<void> {
  const target = findOpenMessage();
  if (!target) {
    reportMiss();
    return;
  }
  if (target.permMsgId === lastKey) return;
  lastKey = target.permMsgId;

  const startedAt = performance.now();
  try {
    const message = await source.getRaw();
    const elapsed = Math.round(performance.now() - startedAt);

    // Le budget d'analyse est de 150 ms (§9). La récupération du brut s'impute dessus.
    const breakdown = Object.entries(message.timings ?? {})
      .map(([step, ms]) => `${step} ${ms}`)
      .join(' · ');
    const headers = previewHeaders(message.raw);
    console.info(
      `${LOG} « ${peekSubject(headers)} » · ${message.raw.byteLength} octets · ${elapsed} ms` +
        `${breakdown ? ` [${breakdown}]` : ''} · source ${message.sourceId}`,
    );

    await analyze(message);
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
    // Preuve d'injection : sans elle, un silence total est ambigu.
    console.info(`${LOG} content script actif · ${location.pathname}`);
    warmUp(); // charge l'index du cache hors du chemin critique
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
