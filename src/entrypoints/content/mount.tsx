import { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { browser } from 'wxt/browser';
import { createShadowRootUi } from 'wxt/client';
import type { ContentScriptContext } from 'wxt/client';
import {
  detectInterface,
  findOpenMessage,
  findOpenMessageElement,
  looksLikeMessageView,
  probe,
} from '../../adapters/gmail/dom-probe';
import { warmUp } from '../../adapters/gmail/raw-cache';
import { detectGmailTheme } from '../../adapters/gmail/theme';
import { createViewOmSource } from '../../adapters/gmail/view-om-source';
import {
  excludeSender,
  loadPreferences,
  onPreferencesChanged,
} from '../../adapters/storage/preferences';
import type { Locale } from '../../core/knowledge/locale';
import { DEFAULT_LOCALE, declaredLanguages, resolveLocale } from '../../core/knowledge/locale';
import { bytesToBinaryString } from '../../core/parsing/bytes';
import { MessageAccessError } from '../../types/message-source';
import type { AnalyzeRequest, AnalyzeResponse } from '../../types/messages';
import { Banner } from '../../ui/Banner';
import type { BannerState } from '../../ui/Banner';
import './style.css';

/**
 * Montage de l'interface injectée.
 *
 * Le content script ne parse rien et n'applique aucune règle : il récupère le brut, l'envoie au
 * service worker, et affiche ce qui revient (ADR 004).
 *
 * L'interface vit dans un Shadow DOM. C'est ce qui garantit l'exigence du §8 — « aucun style qui
 * casse le rendu Gmail » — par isolation et non par prudence : ni Gmail ni la bannière ne peuvent
 * s'atteindre.
 */

const LOG = '[décodeur]';
const source = createViewOmSource();

/**
 * Micro-store.
 *
 * La bannière est montée **avant** que l'analyse n'existe : la récupération du brut coûte ~250 ms
 * de réseau, mesurés en phase 0, et le §8 décrit une bannière présente dès l'ouverture. Elle doit
 * donc pouvoir changer d'état après son montage. Voir ADR 001.
 */
const listeners = new Set<(state: BannerState) => void>();
let currentState: BannerState = { status: 'loading' };

function setState(next: BannerState): void {
  currentState = next;
  for (const listener of listeners) listener(next);
}

/**
 * La langue suit le même chemin que l'état : résolue une fois, puis republiée si l'utilisateur la
 * change depuis la page d'options. Sans cet abonnement, il faudrait recharger Gmail pour voir le
 * changement — ce qui est exactement le genre de détail qui fait passer un réglage pour cassé.
 */
const localeListeners = new Set<(locale: Locale) => void>();
let currentLocale: Locale = DEFAULT_LOCALE;

function setLocale(next: Locale): void {
  currentLocale = next;
  for (const listener of localeListeners) listener(next);
}

/** Ce que la bannière propose : marquer l'expéditeur comme légitime, puis se taire (§7). */
async function markLegitimate(address: string): Promise<void> {
  await excludeSender('address', address);
  if (currentState.status === 'ready') {
    setState({
      ...currentState,
      assessment: { ...currentState.assessment, excluded: true, findings: [] },
    });
  }
}

function App() {
  const [state, setLocal] = useState<BannerState>(currentState);
  const [locale, setLocalLocale] = useState<Locale>(currentLocale);

  useEffect(() => {
    listeners.add(setLocal);
    localeListeners.add(setLocalLocale);
    return () => {
      listeners.delete(setLocal);
      localeListeners.delete(setLocalLocale);
    };
  }, []);

  return (
    <Banner
      state={state}
      locale={locale}
      onMarkLegitimate={(address) => void markLegitimate(address)}
    />
  );
}

async function analyze(rawBinary: string, messageKey: string): Promise<void> {
  const response = (await browser.runtime.sendMessage({
    type: 'analyze',
    rawBinary,
    messageKey,
  } satisfies AnalyzeRequest)) as AnalyzeResponse | undefined;

  if (response === undefined) {
    setState({ status: 'unavailable', reason: 'Le service d’analyse n’a pas répondu.' });
    return;
  }
  if (response.type === 'parse-error') {
    setState({ status: 'unavailable', reason: 'Le message n’a pas pu être lu.' });
    console.warn(`${LOG} message illisible : ${response.message}`);
    return;
  }

  setState({ status: 'ready', summary: response.summary, assessment: response.assessment });
  console.info(
    `${LOG} ${response.assessment.level} · score ${response.assessment.score} · ` +
      `${response.assessment.findings.map((finding) => finding.ruleId).join(',') || 'aucun signal'}`,
  );
}

export async function startUi(ctx: ContentScriptContext): Promise<void> {
  // Première ligne de la console, avant toute autre chose : elle répond à la question qui précède
  // toutes les autres quand rien ne s'affiche — le script est-il seulement chargé ?
  const report = probe();
  console.info(
    `${LOG} actif · interface ${detectInterface()} · ` +
      `sélecteur ${report.selector ?? 'aucun'} · ${report.candidates} message(s), ` +
      `${report.expanded} déplié(s)`,
  );

  warmUp();

  const preferences = await loadPreferences();
  setLocale(resolveLocale(preferences.locale, declaredLanguages()));
  onPreferencesChanged((next) => setLocale(resolveLocale(next.locale, declaredLanguages())));

  let mountedKey: string | null = null;
  let ui: Awaited<ReturnType<typeof createShadowRootUi>> | null = null;
  /** Le conteneur porteur du thème : Gmail peut changer de thème sans recharger la page. */
  let themedContainer: HTMLElement | null = null;

  async function render(): Promise<void> {
    if (detectInterface() !== 'desktop') return;

    const target = findOpenMessage();
    const anchor = findOpenMessageElement();

    if (target === null || anchor === null) {
      reportBlindSpot();
      return;
    }

    /**
     * Gmail réécrit le DOM du message en permanence, et emporte la bannière avec lui.
     *
     * Se souvenir du message monté ne suffit donc pas : il faut vérifier que ce qui a été monté est
     * toujours là. Sans cette vérification, la première réécriture de Gmail faisait disparaître la
     * bannière définitivement — le message était « déjà monté », et plus rien ne la reconstruisait.
     */
    const stillMounted = ui !== null && ui.shadowHost.isConnected;
    if (target.permMsgId === mountedKey && stillMounted) return;
    mountedKey = target.permMsgId;

    ui?.remove();
    setState({ status: 'loading' });

    ui = await createShadowRootUi(ctx, {
      name: 'decodeur-arnaques',
      position: 'inline',
      anchor,
      /**
       * Au-dessus du message, en frère — pas à l'intérieur, en enfant.
       *
       * `first` plaçait la bannière dans le conteneur du message, ce qui l'exposait à la mise en
       * page de Gmail : hauteur étirée par un conteneur en flex, marges héritées, espaces blancs
       * imprévisibles. En frère, la bannière ne dépend plus que de sa propre boîte.
       */
      append: 'before',
      onMount(container) {
        // Le thème est posé sur le conteneur, à l'intérieur du Shadow DOM : une règle CSS du
        // shadow ne peut pas viser un ancêtre situé au dehors, l'hôte ne servirait à rien.
        container.setAttribute('data-theme', detectGmailTheme());
        themedContainer = container;

        const root = ReactDOM.createRoot(container);
        root.render(<App />);
        return root;
      },
      onRemove(root) {
        root?.unmount();
      },
    });
    ui.mount();

    try {
      const message = await source.getRaw();
      await analyze(bytesToBinaryString(message.raw), message.messageKey);
    } catch (error) {
      if (error instanceof MessageAccessError) {
        // Échec explicite, jamais muet : sans en-têtes, on ne dit rien du message (§2.2).
        setState({ status: 'unavailable', reason: reasonToSentence(error) });
        mountedKey = null; // on réessaiera au prochain changement de vue
      } else {
        throw error;
      }
    }
  }

  void render();

  window.addEventListener('hashchange', () => {
    mountedKey = null;
    void render();
  });

  let pending: ReturnType<typeof setTimeout> | undefined;
  new MutationObserver(() => {
    clearTimeout(pending);
    pending = setTimeout(() => {
      // Gmail change de thème sans recharger la page : la bannière doit suivre.
      themedContainer?.setAttribute('data-theme', detectGmailTheme());
      void render();
    }, 250);
  }).observe(document.body, { childList: true, subtree: true });
}

/**
 * Un message est ouvert et la sonde ne le voit pas : le sélecteur a vieilli.
 *
 * Sans ce signalement, un changement du DOM de Gmail rend l'extension muette, et rien ne distingue
 * ce cas d'une liste de messages où il est normal de ne rien afficher. La bannière ne peut pas
 * l'annoncer — il n'y a justement plus d'élément où l'ancrer — mais la console, si.
 *
 * Signalé une fois par chargement : répété à chaque mutation du DOM, il noierait la console.
 */
let blindSpotReported = false;

function reportBlindSpot(): void {
  if (blindSpotReported || !looksLikeMessageView()) return;
  blindSpotReported = true;

  const report = probe();
  console.warn(
    `${LOG} un message semble ouvert mais aucun élément analysable n’a été trouvé — ` +
      `sélecteur retenu : ${report.selector ?? 'aucun'}, ` +
      `${report.candidates} candidat(s), ${report.expanded} déplié(s). ` +
      'Le DOM de Gmail a probablement changé : les sélecteurs de adapters/gmail/dom-probe.ts sont à revoir.',
  );
}

function reasonToSentence(error: MessageAccessError): string {
  switch (error.reason) {
    case 'identifiers-unavailable':
      return 'Le message brut n’a pas pu être identifié dans cette vue.';
    case 'request-failed':
      return 'La récupération du message brut a échoué.';
    case 'unexpected-response':
      return 'La réponse reçue n’avait pas le format attendu.';
    default:
      return 'Le message brut n’est pas accessible.';
  }
}
