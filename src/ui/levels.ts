import type { Locale } from '../core/knowledge/locale';

/**
 * Vocabulaire visuel des niveaux de risque.
 *
 * Le libellé du niveau `aucun` n'est pas décoratif : le §2.2 interdit d'affirmer qu'un message est
 * sûr. « Aucun signal détecté » dit ce qui a été fait, pas ce qui est vrai — et le sous-titre le
 * complète explicitement. La traduction anglaise tient la même ligne : *No signal detected*, jamais
 * *safe*.
 *
 * Style et texte sont séparés : les couleurs ne changent pas avec la langue, et le glossaire
 * réutilise les mêmes classes sans reprendre les libellés.
 */

export type LevelStyle = {
  /** Classes du bandeau. Chaque variante porte sa version sombre. */
  banner: string;
  /** Classes de la pastille de niveau. */
  chip: string;
  /** Symbole textuel, doublé d'un libellé lisible par un lecteur d'écran. */
  symbol: string;
  /**
   * Classe de couleur du mot du niveau, sur l'encre de l'en-tête du volet.
   *
   * L'en-tête est sombre dans les deux thèmes : cette couleur ne se décline donc pas, et c'est
   * voulu — le seul endroit de l'interface qui ne bouge pas est celui qui annonce le verdict.
   */
  word: string;
  /** Couleur du point de la pastille repliée, thème clair et sombre confondus. */
  dot: string;
  /**
   * Barreaux allumés sur l'échelle de risque, sur `LEVEL_RUNGS`.
   *
   * La maquette montre « 3/6 ». Six crans supposeraient six niveaux ; le moteur en a quatre, dont
   * le premier est l'absence de signal. L'échelle en compte donc trois, et `aucun` n'en allume
   * aucun : afficher un barreau pour un message sans signal laisserait entendre un risque
   * résiduel que rien ne mesure.
   */
  rungs: number;
};

/** Hauteur de l'échelle de risque : prudence, suspect, danger. */
export const LEVEL_RUNGS = 3;

export type LevelText = {
  label: string;
  /** Complément affiché à côté du libellé. Vide quand le niveau parle de lui-même. */
  caption: string;
};

export const LEVEL_STYLES: Readonly<Record<string, LevelStyle>> = {
  aucun: {
    banner:
      'border-sand-300 bg-sand-50 text-ink dark:border-night-300 dark:bg-night-50 dark:text-sand-100',
    chip: 'bg-sand-200 text-quill-800 dark:bg-night-300 dark:text-sand-100',
    symbol: '•',
    word: 'text-level-none',
    dot: 'bg-quill-100',
    rungs: 0,
  },
  prudence: {
    banner:
      'border-warn-line bg-warn-bg text-ink dark:border-night-300 dark:bg-night-50 dark:text-sand-100',
    chip: 'bg-warn-line text-warn-text dark:bg-night-300 dark:text-warn-dot',
    symbol: '!',
    word: 'text-level-caution',
    dot: 'bg-warn-dot',
    rungs: 1,
  },
  suspect: {
    banner:
      'border-alert-line bg-alert-bg text-ink dark:border-night-300 dark:bg-night-50 dark:text-sand-100',
    chip: 'bg-alert-line text-alert-text dark:bg-night-300 dark:text-level-suspect',
    symbol: '!!',
    word: 'text-level-suspect',
    dot: 'bg-alert-dot',
    rungs: 2,
  },
  danger: {
    banner:
      'border-alert-dot bg-alert-bg text-ink dark:border-alert-dot dark:bg-night-50 dark:text-sand-100',
    chip: 'bg-alert-dot text-white dark:bg-alert-dot dark:text-white',
    symbol: '!!!',
    word: 'text-level-danger',
    dot: 'bg-alert-dot',
    rungs: 3,
  },
};

export const LEVEL_TEXTS: Readonly<Record<string, Readonly<Record<Locale, LevelText>>>> = {
  aucun: {
    fr: {
      label: 'Aucun signal détecté',
      caption: 'Cela ne garantit pas la légitimité de ce message.',
    },
    en: {
      label: 'No signal detected',
      caption: 'This does not establish that the message is genuine.',
    },
  },
  prudence: {
    fr: { label: 'Prudence', caption: 'Des détails méritent votre attention.' },
    en: { label: 'Caution', caption: 'Some details deserve your attention.' },
  },
  suspect: {
    fr: { label: 'Suspect', caption: 'Plusieurs techniques de fraude connues sont présentes.' },
    en: { label: 'Suspicious', caption: 'Several known fraud techniques are present.' },
  },
  danger: {
    fr: {
      label: 'Danger',
      caption: 'Ne cliquez sur rien et ne répondez pas avant d’avoir lu les détails.',
    },
    en: {
      label: 'Danger',
      caption: 'Click nothing and do not reply before reading the details.',
    },
  },
};

export function styleFor(level: string): LevelStyle {
  return LEVEL_STYLES[level] ?? (LEVEL_STYLES['aucun'] as LevelStyle);
}

export function textFor(level: string, locale: Locale): LevelText {
  const texts = LEVEL_TEXTS[level] ?? (LEVEL_TEXTS['aucun'] as Record<Locale, LevelText>);
  return texts[locale];
}
