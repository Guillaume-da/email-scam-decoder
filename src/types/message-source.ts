/**
 * Abstraction d'accès au message brut RFC 822.
 *
 * Toute la valeur du produit dépend de l'accès aux en-têtes bruts : le DOM de Gmail seul ne les
 * expose pas, et il réécrit les liens et proxifie les images, ce qui fausse les preuves dont la
 * catégorie H a besoin. Trois implémentations sont prévues derrière cette interface — fichier
 * `.eml`, `view=om`, Gmail API — pour que la bascule de l'une à l'autre ne touche pas le moteur.
 *
 * Voir docs/adr/001-acces-message.md.
 */

export type RawMessage = {
  /**
   * Le message RFC 822 complet, en-têtes inclus, **en octets**.
   *
   * Pas une chaîne : chaque partie MIME déclare son propre jeu de caractères, et décoder l'ensemble
   * en UTF-8 à la réception détruirait les corps `8bit` en ISO-8859-1 ou windows-1252. Voir
   * `src/core/parsing/bytes.ts`.
   */
  raw: Uint8Array;
  /** Identifiant de la source ayant produit ce brut. Tracé dans l'onglet « détails techniques ». */
  sourceId: string;
  /** Clé stable du message, utilisée pour le cache. */
  messageKey: string;
  /** Horodatage de récupération, en millisecondes. */
  fetchedAt: number;
  /**
   * Durées par étape, en millisecondes. Diagnostic uniquement.
   *
   * La récupération du brut s'ajoute au budget d'analyse de 150 ms (§9) sans en faire partie :
   * savoir laquelle des étapes domine décide de ce qu'on peut optimiser et de ce qui est
   * incompressible parce que réseau.
   */
  timings?: Record<string, number>;
};

export type MessageAccessReason =
  | 'no-message-open'
  | 'identifiers-unavailable'
  | 'request-failed'
  | 'unexpected-response'
  | 'source-unavailable';

/**
 * Échec d'accès au brut. Toujours remonté, jamais avalé.
 *
 * Le §2.2 interdit d'affirmer qu'un message est sûr : une dégradation silencieuse vers une analyse
 * DOM partielle produirait « aucun signal détecté » sur un message dont on n'a pas lu les en-têtes.
 * L'interface affiche « en-têtes indisponibles » à la place.
 */
export class MessageAccessError extends Error {
  constructor(
    readonly reason: MessageAccessReason,
    message: string,
    override readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'MessageAccessError';
  }
}

export interface MessageSource {
  readonly id: string;
  /** Vrai si la source peut produire un brut dans le contexte courant. */
  isAvailable(): Promise<boolean>;
  /** Récupère le brut, ou lève une `MessageAccessError`. */
  getRaw(): Promise<RawMessage>;
}
