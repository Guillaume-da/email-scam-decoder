/**
 * Génère `src/core/knowledge/generated/public-suffix.ts` à partir de la liste publique.
 *
 * Exécuté **au build uniquement**, jamais au runtime : la promesse « 100 % local » du §2.1 interdit
 * tout appel réseau pendant l'analyse. Le module produit est committé, comme le sera la table des
 * confusables au §H.6.
 *
 *   npx tsx scripts/build-public-suffix.ts
 *
 * Élagage : seule la section ICANN est retenue. La section privée liste des suffixes gérés par des
 * hébergeurs — `github.io`, `s3.amazonaws.com`, `blogspot.fr`. Les garder ferait de
 * `victime.github.io` un domaine enregistrable à part entière, donc « sans rapport » avec
 * `github.io`, ce qui affaiblirait `C3` et `C5` sur les pages d'hameçonnage hébergées gratuitement
 * — exactement la cible de `C13`.
 */

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SOURCE = 'https://publicsuffix.org/list/public_suffix_list.dat';
const OUTPUT = join(import.meta.dirname, '../src/core/knowledge/generated/public-suffix.ts');

const BEGIN_ICANN = '// ===BEGIN ICANN DOMAINS===';
const END_ICANN = '// ===END ICANN DOMAINS===';

async function main(): Promise<void> {
  const response = await fetch(SOURCE);
  if (!response.ok) throw new Error(`${SOURCE} a répondu ${response.status}`);
  const text = await response.text();

  const start = text.indexOf(BEGIN_ICANN);
  const end = text.indexOf(END_ICANN);
  if (start === -1 || end === -1) throw new Error('Section ICANN introuvable : format inattendu.');

  const rules: string[] = [];
  const exceptions: string[] = [];
  const wildcards: string[] = [];

  for (const line of text.slice(start, end).split('\n')) {
    const rule = line.trim();
    if (rule.length === 0 || rule.startsWith('//')) continue;

    if (rule.startsWith('!')) exceptions.push(rule.slice(1).toLowerCase());
    else if (rule.startsWith('*.')) wildcards.push(rule.slice(2).toLowerCase());
    else rules.push(rule.toLowerCase());
  }

  const module = `// Généré par scripts/build-public-suffix.ts — ne pas modifier à la main.
// Source : ${SOURCE}
// Section ICANN uniquement, récupérée le ${new Date().toISOString().slice(0, 10)}.
// ${rules.length} suffixes, ${wildcards.length} joker(s), ${exceptions.length} exception(s).
//
// Données dérivées de la Public Suffix List, sous Mozilla Public License 2.0.
// This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0.
// If a copy of the MPL was not distributed with this file, You can obtain one at
// https://mozilla.org/MPL/2.0/
//
// La MPL est un copyleft par fichier : elle couvre CE fichier, pas le reste du projet,
// qui reste sous licence MIT. Voir NOTICE à la racine.

export const PUBLIC_SUFFIXES: ReadonlySet<string> = new Set(${json(rules)});

/** Règles \`*.suffixe\` : tout label sous ce suffixe est lui-même un suffixe public. */
export const WILDCARD_SUFFIXES: ReadonlySet<string> = new Set(${json(wildcards)});

/** Règles \`!suffixe\` : exceptions qui annulent un joker. */
export const SUFFIX_EXCEPTIONS: ReadonlySet<string> = new Set(${json(exceptions)});
`;

  writeFileSync(OUTPUT, module, 'utf8');
  console.log(
    `écrit ${OUTPUT}\n  ${rules.length} suffixes · ${wildcards.length} jokers · ${exceptions.length} exceptions`,
  );
}

function json(values: string[]): string {
  return JSON.stringify(values.sort());
}

await main();
