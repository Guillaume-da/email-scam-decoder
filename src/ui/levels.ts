/**
 * Vocabulaire visuel des niveaux de risque.
 *
 * Le libellé du niveau `aucun` n'est pas décoratif : le §2.2 interdit d'affirmer qu'un message est
 * sûr. « Aucun signal détecté » dit ce qui a été fait, pas ce qui est vrai — et le sous-titre le
 * complète explicitement.
 *
 * Les couleurs sont déclarées ici plutôt que dans les composants, pour que la phase 5 puisse
 * traduire les libellés sans toucher au style, et que le glossaire réutilise le même code.
 */

export type LevelStyle = {
  label: string;
  /** Complément affiché sous le libellé. Vide quand le niveau parle de lui-même. */
  caption: string;
  /** Classes du bandeau. Chaque variante porte sa version sombre. */
  banner: string;
  /** Classes de la pastille de niveau. */
  chip: string;
  /** Symbole textuel, doublé d'un libellé lisible par un lecteur d'écran. */
  symbol: string;
};

export const LEVEL_STYLES: Readonly<Record<string, LevelStyle>> = {
  aucun: {
    label: 'Aucun signal détecté',
    caption: 'Cela ne garantit pas la légitimité de ce message.',
    banner:
      'border-slate-300 bg-slate-50 text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100',
    chip: 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100',
    symbol: '•',
  },
  prudence: {
    label: 'Prudence',
    caption: 'Des détails méritent votre attention.',
    banner:
      'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-500/60 dark:bg-amber-950/40 dark:text-amber-50',
    chip: 'bg-amber-200 text-amber-950 dark:bg-amber-500/30 dark:text-amber-50',
    symbol: '!',
  },
  suspect: {
    label: 'Suspect',
    caption: 'Plusieurs techniques de fraude connues sont présentes.',
    banner:
      'border-orange-400 bg-orange-50 text-orange-950 dark:border-orange-500/60 dark:bg-orange-950/40 dark:text-orange-50',
    chip: 'bg-orange-300 text-orange-950 dark:bg-orange-500/30 dark:text-orange-50',
    symbol: '!!',
  },
  danger: {
    label: 'Danger',
    caption: 'Ne cliquez sur rien et ne répondez pas avant d’avoir lu les détails.',
    banner:
      'border-red-400 bg-red-50 text-red-950 dark:border-red-500/60 dark:bg-red-950/40 dark:text-red-50',
    chip: 'bg-red-300 text-red-950 dark:bg-red-500/30 dark:text-red-50',
    symbol: '!!!',
  },
};

export function styleFor(level: string): LevelStyle {
  return LEVEL_STYLES[level] ?? (LEVEL_STYLES['aucun'] as LevelStyle);
}

/** « 3 signaux détectés · dont 1 critique » (§8). */
export function summarizeCount(total: number, critical: number): string {
  if (total === 0) return 'aucun signal';
  const signals = total === 1 ? '1 signal détecté' : `${total} signaux détectés`;
  if (critical === 0) return signals;
  return `${signals} · dont ${critical === 1 ? '1 critique' : `${critical} critiques`}`;
}
