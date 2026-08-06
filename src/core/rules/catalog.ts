import type { RuleCategory } from '../../types/finding';

/**
 * Catalogue des identifiants de règles — tout le §6 plus la catégorie H de l'addendum.
 *
 * Distinct du registre : le catalogue liste ce qui **existe comme identifiant**, le registre ce qui
 * est **implémenté**. La séparation permet à `expectations.json` de citer des règles des phases 4 à
 * venir sans que le test d'intégrité ne les prenne pour des fautes de frappe, tout en gardant la
 * garantie qui compte : une règle citée en `forbiddenRules` doit exister quelque part, faute de
 * quoi le test passe par accident.
 */

export type RuleStatus = 'implemented' | 'planned' | 'dropped';

export type CatalogEntry = {
  id: string;
  category: RuleCategory;
  status: RuleStatus;
  /** Une phrase, sans jargon. Reprise telle quelle par le glossaire (§8). */
  label: string;
};

export const CATALOG: readonly CatalogEntry[] = [
  // A — usurpation de l'expéditeur
  { id: 'A1', category: 'a-identity', status: 'implemented', label: 'Nom affiché trompeur' },
  { id: 'A2', category: 'a-identity', status: 'implemented', label: 'Nom affiché = une autre adresse' },
  { id: 'A3', category: 'a-identity', status: 'implemented', label: 'Adresse de réponse divergente' },
  { id: 'A4', category: 'a-identity', status: 'implemented', label: 'Enveloppe divergente' },
  { id: 'A5', category: 'a-identity', status: 'implemented', label: 'Usurpation d’un contact connu' },
  { id: 'A6', category: 'a-identity', status: 'implemented', label: 'Usurpation de votre propre domaine' },
  { id: 'A7', category: 'a-identity', status: 'implemented', label: 'Identifiant de message incohérent' },

  // B — authentification technique
  { id: 'B1', category: 'b-auth', status: 'implemented', label: 'SPF en échec' },
  { id: 'B2', category: 'b-auth', status: 'implemented', label: 'DKIM absent ou invalide' },
  { id: 'B3', category: 'b-auth', status: 'implemented', label: 'DMARC en échec' },
  { id: 'B4', category: 'b-auth', status: 'implemented', label: 'Chaîne de transmission incohérente' },
  { id: 'B5', category: 'b-auth', status: 'implemented', label: 'Signature non alignée' },

  // C — domaines et liens
  { id: 'C1', category: 'c-links', status: 'implemented', label: 'Domaine sosie' },
  { id: 'C3', category: 'c-links', status: 'implemented', label: 'Marque en sous-domaine ou en chemin' },
  { id: 'C4', category: 'c-links', status: 'implemented', label: 'Texte du lien ≠ destination' },
  { id: 'C5', category: 'c-links', status: 'implemented', label: 'Lien sans rapport avec l’expéditeur' },
  { id: 'C6', category: 'c-links', status: 'implemented', label: 'Raccourcisseur d’URL' },
  { id: 'C7', category: 'c-links', status: 'implemented', label: 'Redirection ouverte' },
  { id: 'C8', category: 'c-links', status: 'implemented', label: 'Faux domaine avant l’arobase' },
  { id: 'C9', category: 'c-links', status: 'implemented', label: 'Adresse IP en guise de domaine' },
  { id: 'C10', category: 'c-links', status: 'planned', label: 'TLD à risque' },
  { id: 'C11', category: 'c-links', status: 'implemented', label: 'Lien non chiffré vers un formulaire' },
  { id: 'C12', category: 'c-links', status: 'implemented', label: 'Lien data: ou javascript:' },
  { id: 'C13', category: 'c-links', status: 'implemented', label: 'Page sur un hébergeur gratuit' },
  { id: 'C14', category: 'c-links', status: 'planned', label: 'QR code dans une image' },
  { id: 'C15', category: 'c-links', status: 'implemented', label: 'Lien mailto: vers un tiers' },

  // D — pièces jointes
  { id: 'D1', category: 'd-attachments', status: 'implemented', label: 'Double extension' },
  { id: 'D3', category: 'd-attachments', status: 'implemented', label: 'Exécutable ou script' },
  { id: 'D4', category: 'd-attachments', status: 'implemented', label: 'Document avec macros' },
  { id: 'D5', category: 'd-attachments', status: 'implemented', label: 'Pièce jointe HTML' },
  { id: 'D6', category: 'd-attachments', status: 'implemented', label: 'Image disque' },
  { id: 'D7', category: 'd-attachments', status: 'implemented', label: 'Archive protégée par mot de passe' },

  // E — ingénierie sociale
  { id: 'E1', category: 'e-social', status: 'implemented', label: 'Urgence artificielle' },
  { id: 'E2', category: 'e-social', status: 'implemented', label: 'Demande d’identifiants' },
  { id: 'E3', category: 'e-social', status: 'implemented', label: 'Changement de coordonnées bancaires' },
  { id: 'E4', category: 'e-social', status: 'implemented', label: 'Demande de cartes cadeaux' },
  { id: 'E5', category: 'e-social', status: 'implemented', label: 'Demande de code à usage unique' },
  { id: 'E6', category: 'e-social', status: 'implemented', label: 'Trop beau pour être vrai' },
  { id: 'E7', category: 'e-social', status: 'implemented', label: 'Formule générique' },
  { id: 'E8', category: 'e-social', status: 'implemented', label: 'Demande de confidentialité' },
  { id: 'E9', category: 'e-social', status: 'implemented', label: 'Menace ou chantage' },
  // E10 « qualité de langue » : écartée de la v1, voir ADR 003. Reste au glossaire.
  { id: 'E10', category: 'e-social', status: 'dropped', label: 'Qualité de langue anormale' },

  // F — évasion des filtres
  { id: 'F1', category: 'f-evasion', status: 'implemented', label: 'Texte invisible' },
  { id: 'F4', category: 'f-evasion', status: 'implemented', label: 'Message tout en image' },
  { id: 'F5', category: 'f-evasion', status: 'implemented', label: 'HTML obfusqué' },
  { id: 'F6', category: 'f-evasion', status: 'implemented', label: 'Pixel espion' },

  // G — contexte relationnel
  { id: 'G1', category: 'g-context', status: 'implemented', label: 'Premier contact' },
  { id: 'G2', category: 'g-context', status: 'implemented', label: 'Détournement de fil' },
  { id: 'G3', category: 'g-context', status: 'implemented', label: 'Marque jamais reçue de ce domaine' },
  { id: 'G4', category: 'g-context', status: 'implemented', label: 'Infrastructure inhabituelle' },
  { id: 'G5', category: 'g-context', status: 'implemented', label: 'Désinscription incohérente' },

  // H — caractères trompeurs
  { id: 'H1', category: 'h-charset', status: 'implemented', label: 'Mélange d’alphabets dans un mot' },
  { id: 'H2', category: 'h-charset', status: 'implemented', label: 'Sosie de marque par homoglyphes' },
  { id: 'H3', category: 'h-charset', status: 'implemented', label: 'Caractères invisibles' },
  { id: 'H4', category: 'h-charset', status: 'implemented', label: 'Inversion du sens de lecture' },
  { id: 'H5', category: 'h-charset', status: 'implemented', label: 'Caractères de tag' },
  { id: 'H6', category: 'h-charset', status: 'implemented', label: 'Unicode décoratif' },
  { id: 'H7', category: 'h-charset', status: 'implemented', label: 'Domaine punycode' },
  { id: 'H8', category: 'h-charset', status: 'implemented', label: 'Empilement de diacritiques' },
];

export const CATALOG_IDS: ReadonlySet<string> = new Set(CATALOG.map((entry) => entry.id));

/**
 * Identifiants retirés au profit de la catégorie H. Toute réapparition est une régression.
 * Voir docs/adr/002-identifiants-categorie-h.md.
 */
export const RETIRED_RULE_IDS: ReadonlySet<string> = new Set(['C2', 'F2', 'F3', 'D2']);

export function catalogEntry(id: string): CatalogEntry | null {
  return CATALOG.find((entry) => entry.id === id) ?? null;
}
