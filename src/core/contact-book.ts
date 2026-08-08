import type { Exclusion } from './exclusions';
import { splitExclusions } from './exclusions';
import type { RiskLevel } from '../types/finding';
import type { ParsedEmail } from '../types/parsed-email';
import type { AnalysisContext, KnownContact, KnownSenderDomain } from '../types/rule';

/**
 * Le carnet de contacts, réduit à sa logique — sans stockage.
 *
 * La règle d'apprentissage vivait dans l'adaptateur de stockage, mêlée à l'écriture dans
 * `storage.local`. Elle n'était donc ni testable seule, ni utilisable hors du navigateur : la
 * campagne sur du courrier réel (ADR 011) doit rejouer un carnet qui se remplit message après
 * message, ce que la version persistante ne permet pas.
 *
 * **Deux règles d'apprentissage, et elles ne sont pas anodines.**
 *
 * 1. *On analyse avant d'apprendre.* Enregistrer l'expéditeur puis l'analyser rendrait `G1`
 *    définitivement muette : tout message serait connu au moment où on le juge. C'est l'appelant qui
 *    tient cet ordre — cette fonction reçoit le niveau déjà calculé.
 * 2. *On n'apprend que des messages authentifiés et sans signal sérieux.* Sans ce filtre, le premier
 *    message d'hameçonnage reçu d'un domaine le rendrait « connu », et le second passerait sous les
 *    radars — le carnet travaillerait alors pour l'attaquant.
 */

export const MAX_CONTACTS = 500;
export const MAX_DOMAINS = 500;

export type ContactBook = {
  contacts: KnownContact[];
  domains: KnownSenderDomain[];
};

export const EMPTY_BOOK: ContactBook = { contacts: [], domains: [] };

/** Éviction des moins vus : le carnet doit rester borné sans oublier les habitués. */
export function prune<T extends { messageCount: number }>(entries: T[], max: number): T[] {
  if (entries.length <= max) return entries;
  return [...entries].sort((a, b) => b.messageCount - a.messageCount).slice(0, max);
}

/**
 * Le carnet après ce message, ou `null` si le message ne mérite pas d'y entrer.
 *
 * Rend un nouveau carnet plutôt que de modifier celui reçu : l'appelant décide s'il le persiste, et
 * un `null` se distingue sans ambiguïté d'un carnet inchangé.
 */
export function learnedBook(
  email: ParsedEmail,
  level: RiskLevel,
  book: ContactBook,
): ContactBook | null {
  const from = email.from;
  if (from === null) return null;
  if (level !== 'aucun' && level !== 'prudence') return null;

  const authenticated = email.auth.dmarc.verdict === 'pass' || email.auth.dkim.verdict === 'pass';
  if (!authenticated) return null;

  const authDomain = email.auth.dkim.domain ?? from.domain;
  const seenAt = email.date ?? Date.now();

  const contacts = [...book.contacts];
  const existing = contacts.findIndex(
    (contact) => contact.address.toLowerCase() === from.address.toLowerCase(),
  );
  if (existing >= 0) {
    const previous = contacts[existing] as KnownContact;
    contacts[existing] = {
      ...previous,
      displayName: from.display ?? previous.displayName,
      messageCount: previous.messageCount + 1,
      authDomain,
    };
  } else {
    contacts.push({
      displayName: from.display ?? from.address,
      address: from.address,
      firstSeen: new Date(seenAt).toISOString().slice(0, 10),
      messageCount: 1,
      authDomain,
    });
  }

  const domains = [...book.domains];
  const domainIndex = domains.findIndex((known) => known.domain === from.domain);
  if (domainIndex >= 0) {
    const previous = domains[domainIndex] as KnownSenderDomain;
    domains[domainIndex] = { ...previous, messageCount: previous.messageCount + 1, authDomain };
  } else {
    domains.push({ domain: from.domain, messageCount: 1, authDomain });
  }

  return { contacts: prune(contacts, MAX_CONTACTS), domains: prune(domains, MAX_DOMAINS) };
}

/**
 * Ce que la règle sait en plus du message : le carnet, l'adresse du destinataire, les exclusions.
 *
 * `Delivered-To` plutôt que `To` : c'est l'en-tête posé par le serveur qui a livré, donc la seule
 * adresse dont on soit sûr qu'elle est celle de la boîte — `To` peut contenir n'importe qui.
 */
export function contextFor(
  email: ParsedEmail,
  book: ContactBook,
  exclusions: readonly Exclusion[] = [],
): AnalysisContext {
  const address = email.deliveredTo?.trim() ?? null;
  const { addresses, domains } = splitExclusions(exclusions);
  return {
    userAddress: address,
    userDomain: address === null ? null : (address.split('@')[1]?.toLowerCase() ?? null),
    knownContacts: book.contacts,
    knownSenderDomains: book.domains,
    excludedAddresses: addresses,
    excludedDomains: domains,
  };
}
