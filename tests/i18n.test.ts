import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_LOCALE, LOCALES, isLocale, isLocalePreference, resolveLocale } from '../src/core/knowledge/locale';
import { CATALOG, CATEGORY_LABELS, STATUS_LABELS } from '../src/core/rules/catalog';
import { LEVEL_TEXTS } from '../src/ui/levels';
import { STRINGS, stringsFor } from '../src/ui/strings';

/**
 * L'internationalisation vue comme un contrat, pas comme un ensemble de fichiers.
 *
 * Le §8 impose FR/EN dès le départ et interdit les textes en dur dans les composants. Deux façons
 * d'enfreindre cette règle sans que rien ne casse : oublier une clé dans une langue — l'interface
 * affiche alors `undefined` — ou recopier le français en anglais. Les deux se testent.
 */

describe('résolution de la langue', () => {
  it('respecte un choix explicite, quoi que déclare le navigateur', () => {
    expect(resolveLocale('en', ['fr-FR', 'fr'])).toBe('en');
    expect(resolveLocale('fr', ['en-US'])).toBe('fr');
  });

  it('suit la première langue reconnue du navigateur en mode automatique', () => {
    expect(resolveLocale('auto', ['en-GB', 'fr'])).toBe('en');
    expect(resolveLocale('auto', ['fr-CA'])).toBe('fr');
  });

  it('ignore les langues qu’elle ne sait pas servir', () => {
    // Servir de l'anglais à qui demande de l'espagnol vaut mieux que de servir `undefined` ;
    // c'est la première langue *connue* qui gagne, pas la première déclarée.
    expect(resolveLocale('auto', ['es-ES', 'de', 'en'])).toBe('en');
  });

  it('retombe sur le français sans correspondance', () => {
    expect(resolveLocale('auto', ['es-ES'])).toBe(DEFAULT_LOCALE);
    expect(resolveLocale('auto', [])).toBe(DEFAULT_LOCALE);
  });

  it('reconnaît ses propres valeurs', () => {
    expect(isLocale('fr')).toBe(true);
    expect(isLocale('es')).toBe(false);
    expect(isLocalePreference('auto')).toBe(true);
    expect(isLocalePreference('klingon')).toBe(false);
  });
});

/** Parcourt un objet de textes et rend le chemin de chaque feuille — fonction ou chaîne. */
function leafPaths(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    leafPaths(child, prefix.length === 0 ? key : `${prefix}.${key}`),
  );
}

describe('textes de l’interface', () => {
  it('déclare exactement les mêmes clés dans les deux langues', () => {
    const [reference, ...others] = LOCALES.map((locale) => leafPaths(STRINGS[locale]).sort());
    for (const paths of others) {
      expect(paths).toEqual(reference);
    }
  });

  it.each(LOCALES)('%s ne laisse aucun texte vide', (locale) => {
    const empty = Object.entries(stringsFor(locale))
      .flatMap(([section, value]) =>
        typeof value === 'string'
          ? [[section, value] as const]
          : Object.entries(value as Record<string, unknown>)
              .filter(([, text]) => typeof text === 'string')
              .map(([key, text]) => [`${section}.${key}`, text as string] as const),
      )
      .filter(([, text]) => text.trim().length === 0)
      .map(([path]) => path);

    expect(empty).toEqual([]);
  });

  it('accorde le décompte des signaux avec leur nombre', () => {
    // « 1 signaux détectés » est le genre de détail qui décrédibilise tout le reste du panneau.
    expect(stringsFor('fr').banner.count(1, 0)).toBe('1 signal détecté');
    expect(stringsFor('fr').banner.count(3, 0)).toBe('3 signaux détectés');
    expect(stringsFor('fr').banner.count(3, 1)).toBe('3 signaux détectés · dont 1 critique');
    expect(stringsFor('en').banner.count(1, 0)).toBe('1 signal detected');
    expect(stringsFor('en').banner.count(3, 2)).toBe('3 signals detected · 2 critical');
  });

  it('ne dit jamais qu’un message est sûr, dans aucune langue', () => {
    // §2.2 : le niveau le plus bas décrit ce qui a été fait, jamais ce qui est vrai.
    expect(LEVEL_TEXTS['aucun']?.fr.label).toBe('Aucun signal détecté');
    expect(LEVEL_TEXTS['aucun']?.en.label).toBe('No signal detected');
    for (const locale of LOCALES) {
      expect(LEVEL_TEXTS['aucun']?.[locale].caption.length).toBeGreaterThan(20);
    }
  });
});

/**
 * `_locales/` est la seule entorse à l'ADR 009, et elle a exactement le défaut que l'ADR
 * reprochait à `chrome.i18n` : un `messages.json` est opaque au compilateur. Deux sources
 * nommeraient l'extension, et rien ne les empêcherait de diverger. D'où ce test.
 *
 * La limite de 132 caractères est celle du champ `description` du manifeste, reprise par la fiche
 * du Chrome Web Store comme description courte.
 */
describe('manifeste bilingue', () => {
  const DESCRIPTION_MAX = 132;

  type Messages = Record<string, { message: string }>;

  function messagesFor(locale: string): Messages {
    const path = join(import.meta.dirname, '../src/public/_locales', locale, 'messages.json');
    return JSON.parse(readFileSync(path, 'utf8')) as Messages;
  }

  it.each(LOCALES)('%s nomme l’extension comme l’interface la nomme', (locale) => {
    expect(messagesFor(locale)['extName']?.message).toBe(STRINGS[locale].appName);
  });

  it.each(LOCALES)('%s tient la description dans la limite du manifeste', (locale) => {
    const description = messagesFor(locale)['extDescription']?.message ?? '';
    expect(description.trim().length).toBeGreaterThan(0);
    expect(description.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
  });

  it('ne promet jamais la sûreté d’un message dans la description', () => {
    // §2.2 jusque dans la fiche du store : c'est le premier texte que lit un utilisateur.
    for (const locale of LOCALES) {
      const description = messagesFor(locale)['extDescription']?.message.toLowerCase() ?? '';
      for (const forbidden of ['sûr', 'sécurisé', 'safe', 'secure', 'protège', 'protects']) {
        expect(description, `${locale} promet « ${forbidden} »`).not.toContain(forbidden);
      }
    }
  });
});

describe('libellés du catalogue', () => {
  it.each(LOCALES)('%s nomme chaque règle, chaque catégorie et chaque statut', (locale) => {
    for (const entry of CATALOG) {
      expect(entry.label[locale].trim().length, `${entry.id} sans libellé`).toBeGreaterThan(0);
    }
    for (const [category, label] of Object.entries(CATEGORY_LABELS)) {
      expect(label[locale].trim().length, `${category} sans libellé`).toBeGreaterThan(0);
    }
    for (const [status, label] of Object.entries(STATUS_LABELS)) {
      expect(label[locale].trim().length, `${status} sans libellé`).toBeGreaterThan(0);
    }
  });

  it('couvre chaque catégorie citée par le catalogue', () => {
    const used = new Set(CATALOG.map((entry) => entry.category));
    const declared = new Set(Object.keys(CATEGORY_LABELS));
    expect([...used].filter((category) => !declared.has(category))).toEqual([]);
  });
});
