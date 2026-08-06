import type { Finding, RiskLevel, RuleCategory, Severity } from './finding';
import type { ParsedEmail } from './parsed-email';

/**
 * Contrat d'une règle.
 *
 * Une règle = un fichier = une fonction pure (CLAUDE.md, principe 6). Elle reçoit un `ParsedEmail`
 * et un contexte, elle rend des `Finding`. Elle ne lit ni le DOM, ni les API Chrome, ni le réseau,
 * et elle ne décide pas du niveau de risque — c'est le rôle du scoring.
 */

export type KnownContact = {
  displayName: string;
  address: string;
  firstSeen: string;
  messageCount: number;
  authDomain: string;
};

export type KnownSenderDomain = {
  domain: string;
  messageCount: number;
  authDomain: string;
};

/**
 * Ce que la règle sait en plus du message.
 *
 * Le carnet appris est ce qui distingue un vrai moteur d'un simple vérificateur d'en-têtes :
 * `scenario-02` n'a ni lien ni pièce jointe et une authentification Outlook parfaitement valide.
 * Seuls le carnet et le lexique permettent de le détecter.
 */
export type AnalysisContext = {
  userAddress: string | null;
  userDomain: string | null;
  knownContacts: KnownContact[];
  knownSenderDomains: KnownSenderDomain[];
  /** Expéditeurs marqués « ce message est légitime » par l'utilisateur (§7). */
  excludedAddresses: string[];
  excludedDomains: string[];
};

export type Rule = {
  id: string;
  category: RuleCategory;
  /** Poids nominal. Le `Finding` peut le moduler par sa `confidence`. */
  weight: number;
  defaultSeverity: Severity;
  detect(email: ParsedEmail, context: AnalysisContext): Finding[];
};

export type RiskAssessment = {
  level: RiskLevel;
  score: number;
  findings: Finding[];
  /** Vrai si une règle couperet a forcé le niveau `danger` à elle seule. */
  hasCritical: boolean;
  /** Contributions retenues par catégorie, après plafonnement. Sert l'onglet technique (§8). */
  byCategory: Record<string, number>;
};

export const EMPTY_CONTEXT: AnalysisContext = {
  userAddress: null,
  userDomain: null,
  knownContacts: [],
  knownSenderDomains: [],
  excludedAddresses: [],
  excludedDomains: [],
};
