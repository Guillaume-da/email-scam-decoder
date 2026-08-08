import { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { browser } from 'wxt/browser';
import { createShadowRootUi } from 'wxt/client';
import type { ContentScriptContext } from 'wxt/client';
import { warmUp, watchForErase } from '../../adapters/cache/raw-cache';
import { pickAdapter } from '../../adapters/registry';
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
import type { WebmailAdapter } from '../../types/webmail-adapter';
import { Banner } from '../../ui/Banner';
import type { BannerState } from '../../ui/Banner';
import { AnalysisPanel } from '../../ui/panel/AnalysisPanel';
import './style.css';

/**
 * Montage de l'interface injectée.
 *
 * Le content script ne parse rien et n'applique aucune règle : il récupère le brut, l'envoie au
 * service worker, et affiche ce qui revient (ADR 004).
 *
 * L'interface vit dans un Shadow DOM. C'est ce qui garantit l'exigence du §8 — « aucun style qui
 * casse le rendu du webmail » — par isolation et non par prudence : ni la page ni la bannière ne
 * peuvent s'atteindre.
 *
 * Ce fichier ne nomme aucun webmail. Tout ce qui en dépend passe par le `WebmailAdapter` choisi au
 * démarrage : c'est ce qui permet d'en ajouter un sans rouvrir le point de montage.
 */

const LOG = '[décodeur]';

/** Borne un texte destiné à la console. Voir l'appel dans `analyze`. */
function truncate(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max)}…`;
}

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

/**
 * Le volet est-il ouvert ? Troisième valeur partagée, pour la même raison que les deux autres.
 *
 * La pastille et le volet vivent dans deux racines React distinctes — l'une dans l'en-tête du
 * message, l'autre au bord de la fenêtre (ADR 016) — et doivent pourtant s'accorder : la pastille
 * annonce l'état du volet, le volet se referme sur la pastille. Un état hors des deux arbres est
 * ce qui les tient ensemble sans les coupler.
 */
const openListeners = new Set<(open: boolean) => void>();
let panelOpen = false;

function setPanelOpen(next: boolean): void {
  panelOpen = next;
  for (const listener of openListeners) listener(next);
}

/**
 * Le volet s'ouvre seul à partir de `suspect`.
 *
 * En dessous, il attend d'être demandé. Un panneau qui s'ouvre sur chaque message finit par être
 * refermé sans être lu, et emporte avec lui les messages qui méritaient un regard ; à `suspect`,
 * le §7 considère que plusieurs techniques connues sont réunies, ce qui vaut d'interrompre la
 * lecture. En dessous, la pastille suffit à dire qu'il y a quelque chose à voir.
 */
const AUTO_OPEN_LEVELS: ReadonlySet<string> = new Set(['suspect', 'danger']);

/** Ce que l'interface propose : marquer l'expéditeur comme légitime, puis se taire (§7). */
async function markLegitimate(address: string): Promise<void> {
  await excludeSender('address', address);
  if (currentState.status === 'ready') {
    setState({
      ...currentState,
      assessment: { ...currentState.assessment, excluded: true, findings: [] },
    });
  }
  // Le message n'est plus analysé : il n'y a plus rien à détailler.
  setPanelOpen(false);
}

/** Abonnement commun aux deux racines : état de l'analyse, langue, ouverture du volet. */
function useAnalysis(): { state: BannerState; locale: Locale; open: boolean } {
  const [state, setLocal] = useState<BannerState>(currentState);
  const [locale, setLocalLocale] = useState<Locale>(currentLocale);
  const [open, setLocalOpen] = useState<boolean>(panelOpen);

  useEffect(() => {
    listeners.add(setLocal);
    localeListeners.add(setLocalLocale);
    openListeners.add(setLocalOpen);
    return () => {
      listeners.delete(setLocal);
      localeListeners.delete(setLocalLocale);
      openListeners.delete(setLocalOpen);
    };
  }, []);

  return { state, locale, open };
}

/** Racine 1 — la pastille, dans l'en-tête du message. */
function PillApp() {
  const { state, locale, open } = useAnalysis();

  return (
    <Banner state={state} locale={locale} open={open} onToggle={() => setPanelOpen(!panelOpen)} />
  );
}

/** Racine 2 — le volet, au bord de la fenêtre. Rien à l'écran tant qu'il n'y a rien à détailler. */
function PanelApp() {
  const { state, locale, open } = useAnalysis();
  if (!open || state.status !== 'ready' || state.assessment.excluded) return null;

  return (
    <AnalysisPanel
      summary={state.summary}
      assessment={state.assessment}
      locale={locale}
      onClose={() => setPanelOpen(false)}
      onMarkLegitimate={(address) => void markLegitimate(address)}
    />
  );
}

async function analyze(rawBinary: string, messageKey: string): Promise<void> {
  const response = (await browser.runtime.sendMessage({
    type: 'analyze',
    rawBinary,
    messageKey,
    origin: 'webmail',
  } satisfies AnalyzeRequest)) as AnalyzeResponse | undefined;

  if (response === undefined) {
    setState({ status: 'unavailable', reason: 'Le service d’analyse n’a pas répondu.' });
    return;
  }
  if (response.type === 'parse-error') {
    setState({ status: 'unavailable', reason: 'Le message n’a pas pu être lu.' });
    // Tronqué : la raison vient du parseur MIME, et ses messages d'erreur citent volontiers
    // l'en-tête fautif. Utile pour un signalement, mais un signalement se colle dans un ticket
    // public — on garde de quoi identifier la panne, pas de quoi recopier le message.
    console.warn(`${LOG} message illisible : ${truncate(response.message, 120)}`);
    return;
  }

  setState({ status: 'ready', summary: response.summary, assessment: response.assessment });
  setPanelOpen(
    !response.assessment.excluded &&
      response.assessment.findings.length > 0 &&
      AUTO_OPEN_LEVELS.has(response.assessment.level),
  );
  // Trace de développement seulement. Elle ne porte aucun contenu de message, mais elle écrit une
  // ligne par message ouvert : sur une session de travail, la console garde la trace de ce qui a
  // été lu et de son verdict. Ce n'est pas ce qu'on laisse tourner chez les gens.
  if (import.meta.env.DEV) {
    console.info(
      `${LOG} ${response.assessment.level} · score ${response.assessment.score} · ` +
        `${response.assessment.findings.map((finding) => finding.ruleId).join(',') || 'aucun signal'}`,
    );
  }
}

export async function startUi(ctx: ContentScriptContext): Promise<void> {
  const found = pickAdapter();
  if (found === null) {
    // Ne devrait pas arriver : les `matches` du content script sont dérivés du registre. Si cela
    // se produit quand même, les deux déclarations ont divergé, et le dire vaut mieux que de
    // s'arrêter sans un mot.
    console.warn(`${LOG} aucun adaptateur ne reconnaît ${location.hostname}`);
    return;
  }
  // Retyper plutôt que de s'appuyer sur l'affinement : `render` est une déclaration de fonction,
  // donc hissée, et le compilateur refuse d'y propager un affinement décidé plus haut.
  const adapter: WebmailAdapter = found;

  // Première ligne de la console, avant toute autre chose : elle répond à la question qui précède
  // toutes les autres quand rien ne s'affiche — le script est-il seulement chargé ?
  const report = adapter.probe();
  console.info(
    `${LOG} actif · ${adapter.label} · interface ${adapter.detectInterface()} · ` +
      `sélecteur ${report.selector ?? 'aucun'} · ${report.candidates} message(s), ` +
      `${report.expanded} déplié(s)`,
  );

  warmUp();
  // L'effacement est demandé depuis la page d'options, un autre contexte : sans cette écoute,
  // cet onglet continuerait de servir les bruts qu'il garde en mémoire.
  watchForErase();

  const preferences = await loadPreferences();
  setLocale(resolveLocale(preferences.locale, declaredLanguages()));
  onPreferencesChanged((next) => setLocale(resolveLocale(next.locale, declaredLanguages())));

  let mountedKey: string | null = null;
  let ui: Awaited<ReturnType<typeof createShadowRootUi>> | null = null;
  /** Les conteneurs porteurs du thème : le webmail peut en changer sans recharger la page. */
  const themedContainers = new Set<HTMLElement>();

  /**
   * Le volet est monté une fois, à la racine du document, et y reste.
   *
   * La pastille, elle, est remontée à chaque message : le webmail réécrit l'en-tête du courrier et
   * l'emporte avec lui. Le volet n'a pas ce problème — il est ancré à `body`, que le webmail ne
   * touche pas — et le remonter à chaque message aurait un coût visible, puisqu'il perdrait au
   * passage le signal sélectionné et la position de défilement.
   */
  const dock = await createShadowRootUi(ctx, {
    name: 'email-scam-decoder-panel',
    position: 'inline',
    anchor: document.body,
    append: 'last',
    onMount(container) {
      container.setAttribute('data-theme', adapter.detectTheme());
      themedContainers.add(container);

      const root = ReactDOM.createRoot(container);
      root.render(<PanelApp />);
      return root;
    },
    onRemove(root) {
      root?.unmount();
    },
  });
  dock.mount();

  async function render(): Promise<void> {
    if (adapter.detectInterface() !== 'supported') return;

    const message = adapter.findOpenMessage();

    if (message === null) {
      reportBlindSpot(adapter);
      return;
    }

    /**
     * Le webmail réécrit le DOM du message en permanence, et emporte la bannière avec lui.
     *
     * Se souvenir du message monté ne suffit donc pas : il faut vérifier que ce qui a été monté est
     * toujours là. Sans cette vérification, la première réécriture de Gmail faisait disparaître la
     * bannière définitivement — le message était « déjà monté », et plus rien ne la reconstruisait.
     */
    const stillMounted = ui !== null && ui.shadowHost.isConnected;
    if (message.messageKey === mountedKey && stillMounted) return;
    mountedKey = message.messageKey;

    ui?.remove();
    setState({ status: 'loading' });

    ui = await createShadowRootUi(ctx, {
      name: 'email-scam-decoder-pill',
      position: 'inline',
      anchor: message.anchor,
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
        container.setAttribute('data-theme', adapter.detectTheme());
        themedContainers.add(container);

        const root = ReactDOM.createRoot(container);
        root.render(<PillApp />);
        return root;
      },
      onRemove(root) {
        root?.unmount();
      },
    });
    ui.mount();

    try {
      const raw = await adapter.createSource(message).getRaw();
      await analyze(bytesToBinaryString(raw.raw), raw.messageKey);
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

  adapter.watchNavigation((reason) => {
    if (reason === 'navigation') {
      // Une autre vue, donc un autre message : le repère de remontage ne vaut plus rien.
      mountedKey = null;
    } else {
      // Le webmail change de thème sans recharger la page : l'interface doit suivre.
      const theme = adapter.detectTheme();
      for (const container of themedContainers) container.setAttribute('data-theme', theme);
    }
    void render();
  });
}

/**
 * Un message est ouvert et la sonde ne le voit pas : le sélecteur a vieilli.
 *
 * Sans ce signalement, un changement du DOM du webmail rend l'extension muette, et rien ne distingue
 * ce cas d'une liste de messages où il est normal de ne rien afficher. La bannière ne peut pas
 * l'annoncer — il n'y a justement plus d'élément où l'ancrer — mais la console, si.
 *
 * Signalé une fois par chargement : répété à chaque mutation du DOM, il noierait la console.
 */
let blindSpotReported = false;

function reportBlindSpot(adapter: WebmailAdapter): void {
  if (blindSpotReported || !adapter.looksLikeMessageView()) return;
  blindSpotReported = true;

  const report = adapter.probe();
  console.warn(
    `${LOG} un message semble ouvert mais aucun élément analysable n’a été trouvé — ` +
      `sélecteur retenu : ${report.selector ?? 'aucun'}, ` +
      `${report.candidates} candidat(s), ${report.expanded} déplié(s). ` +
      `Le DOM de ${adapter.label} a probablement changé : ` +
      `les sélecteurs de adapters/${adapter.id}/dom-probe.ts sont à revoir.`,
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
    case 'message-too-large':
      return 'Le message est trop volumineux pour être analysé.';
    default:
      return 'Le message brut n’est pas accessible.';
  }
}
