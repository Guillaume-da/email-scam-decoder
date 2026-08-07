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
};

export type LevelText = {
  label: string;
  /** Complément affiché à côté du libellé. Vide quand le niveau parle de lui-même. */
  caption: string;
};

export const LEVEL_STYLES: Readonly<Record<string, LevelStyle>> = {
  aucun: {
    banner:
      'border-slate-300 bg-slate-50 text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100',
    chip: 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100',
    symbol: '•',
  },
  prudence: {
    banner:
      'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-500/60 dark:bg-amber-950/40 dark:text-amber-50',
    chip: 'bg-amber-200 text-amber-950 dark:bg-amber-500/30 dark:text-amber-50',
    symbol: '!',
  },
  suspect: {
    banner:
      'border-orange-400 bg-orange-50 text-orange-950 dark:border-orange-500/60 dark:bg-orange-950/40 dark:text-orange-50',
    chip: 'bg-orange-300 text-orange-950 dark:bg-orange-500/30 dark:text-orange-50',
    symbol: '!!',
  },
  danger: {
    banner:
      'border-red-400 bg-red-50 text-red-950 dark:border-red-500/60 dark:bg-red-950/40 dark:text-red-50',
    chip: 'bg-red-300 text-red-950 dark:bg-red-500/30 dark:text-red-50',
    symbol: '!!!',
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
