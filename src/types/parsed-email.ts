/**
 * Représentation pivot d'un message, produite par `src/core/parsing/`.
 *
 * Contrat central du projet : les règles ne voient que ce type. Aucune ne touche au DOM, aux API
 * Chrome, ni au parseur MIME sous-jacent.
 *
 * Principe directeur, imposé par le §H.3 : **décoder, analyser, puis seulement normaliser**. Ce
 * type porte donc systématiquement les deux versions d'une valeur — celle qui est arrivée sur le
 * fil, et celle qui s'affiche. Une normalisation trop précoce efface la preuve.
 */

export type Address = {
  /** Nom affiché, décodé (RFC 2047). `null` si absent. */
  display: string | null;
  /** Nom affiché tel qu'il est arrivé, encodage compris. Surface d'analyse de la catégorie H. */
  displayRaw: string | null;
  address: string;
  /** Partie à droite du `@`, en minuscules. Nom d'hôte complet, pas le domaine enregistrable. */
  domain: string;
};

/** Verdict d'un mécanisme d'authentification, lu dans `Authentication-Results`. */
export type AuthVerdict = 'pass' | 'fail' | 'softfail' | 'neutral' | 'none' | 'temperror' | 'permerror' | 'unknown';

export type AuthResult = {
  verdict: AuthVerdict;
  /** Domaine sur lequel porte le verdict : `header.i` / `header.from` / `smtp.mailfrom`. */
  domain: string | null;
  /** Fragment brut correspondant, affiché dans l'onglet « détails techniques » (§8). */
  raw: string | null;
};

/**
 * `ARC-Authentication-Results` conserve le verdict d'un relais **avant** qu'il ne casse SPF.
 *
 * Sans ce champ, un message de liste de diffusion — dont SPF et souvent DMARC échouent par
 * fonctionnement normal du relais — déclencherait `B3`, qui est une règle couperet. Voir ADR 003.
 */
export type ArcResult = {
  instance: number;
  spf: AuthResult;
  dkim: AuthResult;
  dmarc: AuthResult;
};

export type EmailAuth = {
  spf: AuthResult;
  dkim: AuthResult;
  dmarc: AuthResult;
  /** Toutes les signatures DKIM du message, ESP compris. `B5` cherche celle qui est alignée. */
  dkimSignatures: DkimSignature[];
  arc: ArcResult[];
};

export type DkimSignature = {
  /** Domaine signataire (`d=`). */
  domain: string | null;
  /** Sélecteur (`s=`). */
  selector: string | null;
  raw: string;
};

export type ReceivedHop = {
  /** Ordre de traversée : 0 = saut le plus proche du destinataire, tel qu'il apparaît en tête. */
  index: number;
  from: string | null;
  by: string | null;
  /** Adresse IP littérale trouvée dans le saut, s'il y en a une. */
  ip: string | null;
  /** Horodatage du saut, en millisecondes. `null` si absent ou illisible. */
  timestamp: number | null;
  raw: string;
};

export type ExtractedLink = {
  /** Texte de l'ancre, décodé. Vide pour un lien issu du corps texte. */
  anchorText: string;
  href: string;
  /** Nom d'hôte de la cible, en minuscules. `null` si l'URL n'a pas d'hôte (`mailto:`, `data:`). */
  hrefDomain: string | null;
  /** Schéma en minuscules : `https`, `http`, `mailto`, `data`, `javascript`… */
  scheme: string;
  /**
   * Faux quand le lien est masqué à l'écran — `display:none`, `font-size:0`, `opacity:0`.
   * `F1` s'en sert, et les règles de liens doivent pouvoir ignorer l'invisible.
   */
  isVisible: boolean;
  /** Provenance : le corps HTML ou le corps texte. */
  source: 'html' | 'text';
};

export type AttachmentMeta = {
  /** Nom décodé (RFC 2047). Les caractères de contrôle sont **conservés** : `H4` en dépend. */
  filename: string;
  /** Nom tel qu'il apparaît dans l'en-tête, encodage compris. */
  filenameRaw: string | null;
  mimeType: string;
  size: number;
  /** Vrai pour une pièce jointe référencée par `cid:` dans le HTML. */
  isInline: boolean;
  contentId: string | null;
};

export type ImageMeta = {
  src: string;
  /** Nom d'hôte de la source, `null` pour `cid:` et `data:`. */
  domain: string | null;
  width: number | null;
  height: number | null;
  /** Vrai pour une image intégrée au message (`cid:`), analysable hors ligne. */
  isInline: boolean;
};

/** Un en-tête tel qu'il est arrivé : nom d'origine, valeur décodée, ligne brute repliée. */
export type RawHeader = {
  /** Nom en minuscules. */
  key: string;
  /** Nom tel qu'il est écrit dans le message. */
  originalKey: string;
  /** Valeur décodée et dépliée. */
  value: string;
  /** Ligne complète non décodée, pliage compris. Surface d'analyse de la catégorie H. */
  line: string;
};

export type ParsedEmail = {
  /** Tous les en-têtes, dans l'ordre du message, répétitions comprises. */
  headers: RawHeader[];

  from: Address | null;
  replyTo: Address[];
  returnPath: string | null;
  deliveredTo: string | null;
  to: Address[];
  cc: Address[];

  /** Sujet décodé. Caractères invisibles et homoglyphes **conservés**. */
  subject: string;
  /** Sujet tel qu'il est arrivé, encodage RFC 2047 compris. */
  subjectRaw: string | null;

  messageId: string | null;
  inReplyTo: string | null;
  references: string[];
  listId: string | null;
  listUnsubscribe: string | null;
  /** Date d'envoi en millisecondes, lue dans `Date`. */
  date: number | null;

  auth: EmailAuth;
  received: ReceivedHop[];

  bodyText: string;
  bodyHtml: string | null;

  links: ExtractedLink[];
  attachments: AttachmentMeta[];
  images: ImageMeta[];
};
