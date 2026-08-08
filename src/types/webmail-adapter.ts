/**
 * Contrat d'un webmail — la moitié du problème que `MessageSource` ne couvre pas.
 *
 * `MessageSource` abstrait la production des octets ; il ne dit rien de *quel* message est ouvert,
 * de l'endroit où accrocher la pastille, du thème affiché, ni du moment où la vue change. Ces
 * quatre-là étaient jusqu'ici écrits en dur dans le point de montage, ce qui rendait impossible
 * l'adaptateur par webmail annoncé au §5 de docs/PROJET.md.
 *
 * Un adaptateur est le seul endroit du projet autorisé à connaître un webmail nommé. Le moteur ne
 * le voit pas (`src/core/` reste pur, CLAUDE.md principe 6) et le point de montage ne voit que ce
 * contrat.
 */

import type { MessageSource } from './message-source';

/** Thème réellement peint par le webmail, mesuré et non supposé. */
export type Theme = 'light' | 'dark';

/**
 * Ce que la sonde a vu, pour qu'un sélecteur périmé se diagnostique au lieu de se deviner.
 *
 * Fait partie du contrat et non de l'adaptateur : c'est ce que le point de montage journalise
 * quand un message semble ouvert sans qu'aucun élément analysable ne soit trouvé.
 */
export type ProbeReport = {
  selector: string | null;
  candidates: number;
  expanded: number;
};

/**
 * Le message ouvert, tel qu'une seule lecture du DOM le rend.
 *
 * Les deux informations partent ensemble à dessein. Auparavant le point de montage cherchait
 * l'élément d'ancrage, et la source refaisait sa propre recherche de l'identifiant juste après :
 * rien ne garantissait que les deux lectures voyaient le même message, puisque le webmail réécrit
 * son DOM entre-temps. La pastille pouvait donc annoncer l'analyse d'un message voisin — le §2.2
 * interdit d'attribuer à un message les preuves d'un autre.
 *
 * @typeParam Locator - ce dont l'adaptateur a besoin pour aller chercher le brut. Opaque pour tout
 * le monde sauf lui : il le produit et le consomme sans jamais le faire traverser une frontière.
 */
export type OpenMessage<Locator = unknown> = {
  /**
   * Clé stable et globalement unique du message — fournisseur compris.
   *
   * Sert à la fois de clé de cache et de repère de remontage. Voir `cacheKey` dans
   * `src/adapters/cache/raw-cache.ts` : la forme y est définie une fois pour toutes.
   */
  messageKey: string;
  /** Élément avant lequel la pastille est insérée, en frère et non en enfant. */
  anchor: HTMLElement;
  /** Charge utile propre à l'adaptateur. */
  locator: Locator;
};

/**
 * Toutes les interfaces d'un webmail ne sont pas prises en charge : Gmail sert une version mobile
 * et un HTML simplifié sous le même domaine, que les sélecteurs de l'adaptateur ne visent pas.
 *
 * Sans cette distinction, une interface non prise en charge se signale par « 0 élément trouvé », ce
 * qui se lit comme un sélecteur périmé et envoie le débogage dans la mauvaise direction.
 */
export type InterfaceSupport = 'supported' | 'unsupported';

/**
 * Pourquoi la vue a peut-être changé.
 *
 * La distinction n'est pas décorative. `navigation` veut dire « un autre message » : le repère de
 * remontage doit être oublié. `mutation` veut dire « le webmail a réécrit son DOM » : la pastille a
 * pu être emportée, il faut vérifier, mais le message est peut-être le même.
 */
export type NavigationChange = 'navigation' | 'mutation';

export interface WebmailAdapter<Locator = unknown> {
  /** Identifiant court, préfixe des clés de cache et des traces. `'gmail'`, `'outlook'`. */
  readonly id: string;
  /** Nom du service tel qu'on l'écrit à l'utilisateur. */
  readonly label: string;
  /** Intitulé exact du menu qui affiche le message brut, dans l'interface du webmail. */
  rawActionLabel(locale: string): string;
  /** Cet adaptateur reconnaît-il l'emplacement courant ? */
  matches(loc?: Location): boolean;
  /** L'interface servie est-elle celle que les sélecteurs visent ? */
  detectInterface(): InterfaceSupport;
  /** Le message ouvert, ou `null` s'il n'y en a pas d'analysable. */
  findOpenMessage(root?: ParentNode): OpenMessage<Locator> | null;
  detectTheme(): Theme;
  /** S'abonne aux changements de vue du SPA. Rend la fonction de désabonnement. */
  watchNavigation(onChange: (reason: NavigationChange) => void): () => void;
  /** La source de brut du message désigné. */
  createSource(message: OpenMessage<Locator>): MessageSource;
  /** Diagnostic de sélecteur périmé. */
  probe(root?: ParentNode): ProbeReport;
  /** Une vue de message semble-t-elle ouverte, d'après l'URL seule ? */
  looksLikeMessageView(): boolean;
}
