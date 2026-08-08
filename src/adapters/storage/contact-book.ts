import { browser } from 'wxt/browser';
import type { ContactBook } from '../../core/contact-book';
import { EMPTY_BOOK, contextFor, learnedBook } from '../../core/contact-book';
import type { Exclusion } from '../../core/exclusions';
import type { RiskLevel } from '../../types/finding';
import type { ParsedEmail } from '../../types/parsed-email';
import type { AnalysisContext } from '../../types/rule';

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

/** Oublie tous les correspondants appris. Voir `eraseLocalData`. */
export async function clearContactBook(): Promise<void> {
  await browser.storage.local.remove(STORAGE_KEY);
}

export async function loadContactBook(): Promise<ContactBook> {
  try {
    const stored = await browser.storage.local.get(STORAGE_KEY);
    const book = stored[STORAGE_KEY] as ContactBook | undefined;
    return book ?? EMPTY_BOOK;
  } catch {
    return EMPTY_BOOK;
  }
}

export async function buildContext(
  email: ParsedEmail,
  book: ContactBook,
  exclusions: readonly Exclusion[] = [],
): Promise<AnalysisContext> {
  return contextFor(email, book, exclusions);
}

export async function learnFrom(
  email: ParsedEmail,
  level: RiskLevel,
  book: ContactBook,
): Promise<boolean> {
  const next = learnedBook(email, level, book);
  if (next === null) return false;

  await browser.storage.local.set({ [STORAGE_KEY]: next satisfies ContactBook });
  return true;
}
