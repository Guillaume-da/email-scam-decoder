import { browser } from 'wxt/browser';
import type { Exclusion } from '../../core/exclusions';
import { splitExclusions } from '../../core/exclusions';
import type { RiskLevel } from '../../types/finding';
import type { ParsedEmail } from '../../types/parsed-email';
import type { AnalysisContext, KnownContact, KnownSenderDomain } from '../../types/rule';

/**
 * Carnet de contacts appris (§7).
 *
 * Mémorise localement les couples déjà vus — adresse, nom affiché, domaine d'authentification — et
 * alimente `A5`, `G1`, `G3` et `G4`. C'est lui qui distingue un vrai moteur d'un simple vérificateur
 * d'en-têtes : `scenario-02` n'a ni lien, ni pièce jointe, ni anomalie technique, et seul le carnet
 * permet de voir qu'un contact connu écrit depuis une adresse nouvelle.
 *
 * **Deux règles d'apprentissage, et elles ne sont pas anodines.**
 *
 * 1. *On analyse avant d'apprendre.* Enregistrer l'expéditeur puis l'analyser rendrait `G1`
 *    définitivement muette : tout message serait connu au moment où on le juge.
 * 2. *On n'apprend que des messages authentifiés et sans signal sérieux.* Sans ce filtre, le premier
 *    message d'hameçonnage reçu d'un domaine le rendrait « connu », et le second passerait sous les
 *    radars — le carnet travaillerait alors pour l'attaquant.
 */

const STORAGE_KEY = 'contact-book';
const MAX_CONTACTS = 500;
const MAX_DOMAINS = 500;

type ContactBook = {
  contacts: KnownContact[];
  domains: KnownSenderDomain[];
};

const EMPTY: ContactBook = { contacts: [], domains: [] };

/** Oublie tous les correspondants appris. Voir `eraseLocalData`. */
export async function clearContactBook(): Promise<void> {
  await browser.storage.local.remove(STORAGE_KEY);
}

export async function loadContactBook(): Promise<ContactBook> {
  try {
    const stored = await browser.storage.local.get(STORAGE_KEY);
    const book = stored[STORAGE_KEY] as ContactBook | undefined;
    return book ?? EMPTY;
  } catch {
    return EMPTY;
  }
}

export async function buildContext(
  email: ParsedEmail,
  book: ContactBook,
  exclusions: readonly Exclusion[] = [],
): Promise<AnalysisContext> {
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

/**
 * Enregistre l'expéditeur, si et seulement si le message mérite d'être pris pour référence.
 *
 * Le message doit être authentifié — DMARC ou DKIM valide — et n'avoir dépassé aucun seuil sérieux.
 * Un message `suspect` ou `danger` n'entre jamais au carnet, quelle que soit son authentification.
 */
export async function learnFrom(
  email: ParsedEmail,
  level: RiskLevel,
  book: ContactBook,
): Promise<boolean> {
  const from = email.from;
  if (from === null) return false;
  if (level !== 'aucun' && level !== 'prudence') return false;

  const authenticated = email.auth.dmarc.verdict === 'pass' || email.auth.dkim.verdict === 'pass';
  if (!authenticated) return false;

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

  await browser.storage.local.set({
    [STORAGE_KEY]: {
      // Éviction des moins vus : le carnet doit rester borné sans oublier les habitués.
      contacts: prune(contacts, MAX_CONTACTS),
      domains: prune(domains, MAX_DOMAINS),
    } satisfies ContactBook,
  });
  return true;
}

function prune<T extends { messageCount: number }>(entries: T[], max: number): T[] {
  if (entries.length <= max) return entries;
  return [...entries].sort((a, b) => b.messageCount - a.messageCount).slice(0, max);
}
