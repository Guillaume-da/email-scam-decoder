import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LOCALES } from '../src/core/knowledge/locale';
import { CATALOG } from '../src/core/rules/catalog';

/**
 * La fiche du store existe en deux exemplaires par langue, et pour une bonne raison.
 *
 * Le `.md` documente le texte — il est relu, commenté, encadré de consignes sur ce qu'il ne faut
 * pas écrire. Le `.txt` est ce qu'on colle dans le tableau de bord : le champ « description
 * détaillée » conserve les retours à la ligne tels quels, donc un texte replié à 100 caractères
 * arrive replié à 100 caractères dans la fiche publiée.
 *
 * Deux fichiers portant le même texte finissent toujours par diverger. C'est l'objet de ce test :
 * le `.txt` doit rester mot pour mot le bloc du `.md`, et rester déplié.
 */

const STORE_DIR = join(import.meta.dirname, '../docs/store');

/** Le titre de la section dont le bloc de code porte la description détaillée, par langue. */
const HEADINGS: Record<(typeof LOCALES)[number], string> = {
  fr: '## Description détaillée',
  en: '## Detailed description',
};

/** Limite du champ « description détaillée » du Chrome Web Store. */
const DESCRIPTION_MAX = 16_000;

function read(name: string): string {
  return readFileSync(join(STORE_DIR, name), 'utf8');
}

/** Rend le contenu du premier bloc ``` qui suit le titre donné. */
function fencedBlock(markdown: string, heading: string): string {
  const start = markdown.indexOf(heading);
  expect(start, `section « ${heading} » introuvable`).toBeGreaterThanOrEqual(0);

  const open = markdown.indexOf('\n```\n', start);
  const close = markdown.indexOf('\n```\n', open + 1);
  expect(open, 'bloc de code ouvrant introuvable').toBeGreaterThan(0);
  expect(close, 'bloc de code fermant introuvable').toBeGreaterThan(open);

  return markdown.slice(open + 5, close + 1);
}

/**
 * Réduit un texte à sa suite de mots : les retours à la ligne et la largeur de repli disparaissent,
 * la moindre différence de vocabulaire ou de ponctuation subsiste. La normalisation NFC évite
 * qu'un « é » précomposé et un « e » suivi d'un accent combinant passent pour deux textes.
 */
function words(text: string): string {
  return text.normalize('NFC').replace(/\s+/g, ' ').trim();
}

describe.each(LOCALES)('fiche du store — %s', (locale) => {
  const detailed = fencedBlock(read(`listing.${locale}.md`), HEADINGS[locale]);
  const pasted = read(`listing.${locale}.txt`);

  it('colle mot pour mot le texte documenté dans le Markdown', () => {
    // En cas d'échec : le texte a été modifié d'un seul côté. Reporter la modification dans
    // l'autre fichier — le `.txt` est la version collable, le `.md` la version relue.
    expect(words(pasted)).toBe(words(detailed));
  });

  it('garde un paragraphe par ligne, sans repli', () => {
    // Un repli se reconnaît à sa coupure : la ligne s'arrête au milieu d'une phrase. Toute ligne
    // de la version collable doit donc se terminer sur une ponctuation, ou être un intertitre.
    const wrapped = pasted
      .split('\n')
      .map((line) => line.trimEnd())
      .filter((line) => line.length > 0)
      .filter((line) => !/[.;:?!]$/.test(line))
      .filter((line) => line !== line.toLocaleUpperCase(locale));

    expect(wrapped, 'lignes coupées en plein milieu d’une phrase').toEqual([]);
  });

  it('tient dans le champ du tableau de bord', () => {
    expect(pasted.trim().length).toBeGreaterThan(0);
    expect(pasted.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
  });

  it('annonce le nombre de règles réellement implémentées', () => {
    // « 57 RÈGLES » est une promesse vérifiable, et un relecteur du store compare la fiche au
    // paquet. Les règles abandonnées ou seulement prévues ne comptent pas.
    const implemented = CATALOG.filter((entry) => entry.status === 'implemented').length;
    const announced = /^(\d+) (?:RÈGLES|RULES)\b/m.exec(pasted);

    expect(announced, 'intertitre du décompte de règles introuvable').not.toBeNull();
    expect(Number(announced?.[1])).toBe(implemented);
  });
});
