/**
 * Sonde DOM Gmail — la seule chose qu'on demande au DOM.
 *
 * Le DOM ne sert qu'à identifier *quel* message est ouvert et *quel* compte est actif. Il ne sert
 * jamais à extraire des preuves : Gmail réécrit les liens (`data-saferedirecturl`), proxifie les
 * images et normalise l'affichage, ce qui fausserait les catégories C et H.
 *
 * L'adresse du compte n'est volontairement pas lue ici : elle est dérivée de l'en-tête
 * `Delivered-To` du message brut en phase 1, ce qui supprime une dépendance au DOM.
 */

export type GmailTarget = {
  /** Identifiant permanent du message ouvert, tel qu'attendu par `view=om`. */
  permMsgId: string;
  /** Index de compte de l'URL `/mail/u/N/`. Vaut `'0'` par défaut. */
  accountIndex: string;
};

/** `/mail/u/1/#inbox/...` → `'1'`. */
export function readAccountIndex(pathname: string = location.pathname): string {
  return /\/mail\/u\/(\d+)\b/.exec(pathname)?.[1] ?? '0';
}

/**
 * Gmail sert plusieurs interfaces sous le même domaine : la version bureau sous `/mail/u/N/`, la
 * version mobile sous `/mail/mu/`, et le HTML simplifié sous `/mail/h/`. Les sélecteurs de cet
 * adaptateur ne valent que pour la première.
 *
 * Sans ce test, une interface non prise en charge se signale par « 0 élément trouvé », ce qui se
 * lit comme un sélecteur périmé et envoie le débogage dans la mauvaise direction.
 */
export type GmailInterface = 'desktop' | 'mobile' | 'basic-html' | 'unknown';

export function detectInterface(pathname: string = location.pathname): GmailInterface {
  if (/\/mail\/u\/\d+\b/.test(pathname)) return 'desktop';
  if (/\/mail\/mu\b/.test(pathname)) return 'mobile';
  if (/\/mail\/h\b/.test(pathname)) return 'basic-html';
  return 'unknown';
}

/**
 * Trouve le message actuellement déplié.
 *
 * Un fil peut contenir plusieurs messages : c'est le cas que la matrice de validation surveille.
 * Gmail replie les messages lus et laisse le message ouvert monté avec son corps visible
 * (`.a3s`). On retient le dernier message déplié du fil, qui est celui affiché à l'écran.
 */
/**
 * Sélecteurs essayés dans l'ordre, du plus précis au plus tolérant.
 *
 * Gmail change son rendu sans préavis : la seule protection réalisable est de ne pas dépendre d'un
 * unique attribut. `data-message-id` est le repère historique ; `data-legacy-message-id` le double
 * dans certaines vues et survivrait à la disparition du premier.
 */
const MESSAGE_SELECTORS = ['[data-message-id]', '[data-legacy-message-id]'] as const;

/** Marqueurs du corps d'un message déplié. `.a3s` est le plus stable, `.ii` son enveloppe. */
const BODY_SELECTORS = ['.a3s', '.ii'] as const;

/** Ce que la sonde a vu, pour qu'un sélecteur périmé se diagnostique au lieu de se deviner. */
export type ProbeReport = {
  selector: string | null;
  candidates: number;
  expanded: number;
};

export function probe(root: ParentNode = document): ProbeReport {
  for (const selector of MESSAGE_SELECTORS) {
    const candidates = Array.from(root.querySelectorAll<HTMLElement>(selector));
    if (candidates.length === 0) continue;
    return {
      selector,
      candidates: candidates.length,
      expanded: candidates.filter(isExpanded).length,
    };
  }
  return { selector: null, candidates: 0, expanded: 0 };
}

function isExpanded(element: HTMLElement): boolean {
  return BODY_SELECTORS.some((selector) => element.querySelector(selector) !== null);
}

export function findOpenMessageElement(root: ParentNode = document): HTMLElement | null {
  for (const selector of MESSAGE_SELECTORS) {
    const candidates = Array.from(root.querySelectorAll<HTMLElement>(selector));
    if (candidates.length === 0) continue;

    // Un fil replie les messages lus et laisse le message ouvert monté avec son corps visible.
    // Faute de corps identifiable, on retient le dernier du fil plutôt que d'abandonner : un
    // marqueur de corps renommé ne doit pas priver l'utilisateur de toute analyse.
    const expanded = candidates.filter(isExpanded);
    return expanded.at(-1) ?? candidates.at(-1) ?? null;
  }
  return null;
}

/**
 * Une vue de message est-elle ouverte, d'après l'URL seule ?
 *
 * Sert à distinguer deux silences que rien ne séparait : « aucun message ouvert », qui est normal
 * dans une liste, et « un message est ouvert mais la sonde ne le trouve pas », qui signale un
 * sélecteur périmé. Le second doit se voir, sans quoi l'extension paraît simplement inactive.
 */
export function looksLikeMessageView(hash: string = location.hash): boolean {
  // Le dernier segment porte l'identifiant du fil, quelle que soit la vue qui y mène : `#inbox/…`,
  // mais aussi `#search/facture/…` ou `#label/Perso/…`. Ne reconnaître que la première laissait
  // les autres sans diagnostic — précisément les vues où l'on cherche pourquoi rien ne s'affiche.
  return /\/[A-Za-z0-9._-]{10,}$/.test(hash);
}

export function findOpenMessage(root: ParentNode = document): GmailTarget | null {
  const target = findOpenMessageElement(root);
  if (!target) return null;

  const permMsgId = readPermMsgId(target);
  if (!permMsgId) return null;

  return { permMsgId, accountIndex: readAccountIndex() };
}

/**
 * Gmail expose l'identifiant sous deux formes selon les vues :
 * `data-message-id="#msg-f:1837..."` et `data-legacy-message-id="1837..."`.
 * `view=om` attend la forme `msg-f:<id>`.
 */
export function readPermMsgId(el: HTMLElement): string | null {
  const raw = el.getAttribute('data-message-id');
  if (raw) {
    const normalized = raw.replace(/^#/, '');
    if (/^msg-[af]:\d+$/.test(normalized)) return normalized;
  }

  const legacy = el.getAttribute('data-legacy-message-id');
  if (legacy && /^[0-9a-f]+$/i.test(legacy)) return `msg-f:${BigInt(`0x${legacy}`).toString(10)}`;

  return null;
}
