import type { Locale } from '../core/knowledge/locale';
import { stringsFor } from './strings';

/**
 * Les cinq sévérités du moteur, ramenées aux trois tons de la maquette.
 *
 * Le moteur distingue `critical`, `high`, `medium`, `low` et `info` parce que le scoring en a
 * besoin. La liste des signaux, elle, doit se lire d'un coup d'œil : trois tons suffisent, et
 * au-delà l'utilisateur ne distingue plus rien. La nuance qui compte vraiment — `critical`, la
 * règle couperet — n'est pas perdue pour autant : elle reste marquée par sa propre étiquette dans
 * le détail du signal.
 *
 * Le libellé porte la même information que la couleur, à dessein : un ton seul serait illisible
 * pour un daltonisme rouge-vert, et l'ordre visuel des trois pastilles n'est pas évident.
 */

export type SeverityTone = 'alert' | 'warn' | 'info';

export type ToneStyle = {
  /** Le point en tête de ligne. */
  dot: string;
  /** L'étiquette textuelle — ÉLEVÉ, MOYEN, INFO. */
  tag: string;
};

const TONE_STYLES: Readonly<Record<SeverityTone, ToneStyle>> = {
  alert: { dot: 'bg-alert-dot', tag: 'text-alert-text dark:text-level-suspect' },
  warn: { dot: 'bg-warn-dot', tag: 'text-warn-text dark:text-warn-dot' },
  info: { dot: 'bg-sand-500', tag: 'text-quill-500 dark:text-quill-300' },
};

export function toneFor(severity: string): SeverityTone {
  if (severity === 'critical' || severity === 'high') return 'alert';
  if (severity === 'info') return 'info';
  return 'warn';
}

export function toneStyleFor(severity: string): ToneStyle {
  return TONE_STYLES[toneFor(severity)];
}

export function toneLabelFor(severity: string, locale: Locale): string {
  return stringsFor(locale).severity[toneFor(severity)];
}
