/**
 * Le registre des webmails pris en charge.
 *
 * Un seul endroit décide quel adaptateur s'applique. Ajouter un webmail, c'est écrire son
 * adaptateur et l'inscrire ici — rien d'autre dans le projet ne doit changer, c'est le test qui dit
 * si l'abstraction tient.
 *
 * Le premier qui reconnaît l'emplacement gagne. L'ordre n'a donc d'importance que si deux
 * adaptateurs revendiquaient le même hôte, ce qui serait un défaut à corriger plutôt qu'une
 * priorité à arbitrer.
 */

import { gmailAdapter } from './gmail/adapter';
import type { WebmailAdapter } from '../types/webmail-adapter';

export const ADAPTERS: readonly WebmailAdapter[] = [gmailAdapter];

export function pickAdapter(loc: Location = location): WebmailAdapter | null {
  return ADAPTERS.find((adapter) => adapter.matches(loc)) ?? null;
}

/**
 * Les webmails déclarés, dans la langue demandée : « Gmail (« Afficher l'original ») ».
 *
 * Sert la ligne de confidentialité de la page d'options, qui doit décrire l'unique requête réseau
 * de l'extension. Cette page vit hors de tout webmail : elle n'a pas d'adaptateur courant, et c'est
 * la liste entière qu'elle doit nommer — sans quoi la phrase promettrait moins, ou plus, que ce que
 * l'extension fait réellement.
 */
export function describeProviders(locale: string): string {
  // Les guillemets suivent la langue : des chevrons français dans une phrase anglaise se remarquent
  // autant qu'une faute, et cette ligne est celle que l'on lit pour juger du sérieux du reste.
  const [open, close] = locale === 'en' ? ['“', '”'] : ['« ', ' »'];
  return ADAPTERS.map(
    (adapter) => `${adapter.label} (${open}${adapter.rawActionLabel(locale)}${close})`,
  ).join(', ');
}
