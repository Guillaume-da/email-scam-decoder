/**
 * Génère `src/core/knowledge/generated/confusables.ts` à partir de la table UTS #39.
 *
 * Exécuté **au build uniquement** (§H.6). Le module produit est committé, le runtime ne fait aucune
 * requête réseau — la promesse « 100 % local » du §2.1 reste intacte.
 *
 *   npx tsx scripts/build-confusables.ts
 *
 * Élagage : `confusables.txt` fait plusieurs milliers d'entrées, dont l'immense majorité ne nous
 * concerne pas — des accents hébreux confondus avec d'autres accents hébreux, par exemple. Ce qui
 * compte ici, ce sont les caractères dont le **squelette** tombe dans le répertoire d'un
 * identifiant : lettres latines, chiffres, point et tiret. C'est le seul répertoire dans lequel un
 * nom de domaine ou une marque peut être imité.
 *
 * On conserve en plus les correspondances multi-caractères (`rn` → `m`, `cl` → `d`, `vv` → `w`),
 * que le §H.0 signale explicitement et qu'une table caractère-à-caractère manquerait.
 */

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const CONFUSABLES_URL = 'https://www.unicode.org/Public/security/latest/confusables.txt';
const STATUS_URL = 'https://www.unicode.org/Public/security/latest/IdentifierStatus.txt';
const OUTPUT = join(import.meta.dirname, '../src/core/knowledge/generated/confusables.ts');

/** Répertoire des identifiants qui nous intéresse : ce qui compose un domaine ou un nom de marque. */
const IDENTIFIER_TARGET = /^[a-z0-9.-]+$/;

type Mapping = { source: string; target: string };

function parseCodePoints(field: string): string {
  return field
    .trim()
    .split(/\s+/)
    .map((hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .join('');
}

function parseConfusables(text: string): Mapping[] {
  const mappings: Mapping[] = [];

  for (const line of text.split('\n')) {
    const payload = line.split('#')[0]?.trim();
    if (payload === undefined || payload.length === 0) continue;

    const [rawSource, rawTarget] = payload.split(';');
    if (rawSource === undefined || rawTarget === undefined) continue;

    const source = parseCodePoints(rawSource);
    const target = parseCodePoints(rawTarget);
    if (source.length === 0 || target.length === 0 || source === target) continue;

    // On ne garde que ce qui imite un identifiant. La cible est comparée en minuscules :
    // `А` cyrillique majuscule vise `A`, qui compte autant que `a` pour un nom de domaine.
    if (!IDENTIFIER_TARGET.test(target.toLowerCase())) continue;
    if (IDENTIFIER_TARGET.test(source.toLowerCase())) continue; // déjà dans le répertoire

    mappings.push({ source, target: target.toLowerCase() });
  }

  return mappings;
}

/**
 * `IdentifierStatus.txt` n'énumère que les caractères **autorisés** dans un identifiant.
 *
 * Le statut « Restricted » n'y figure jamais : c'est le complément, et Unicode ne le liste pas —
 * il couvrirait l'essentiel du répertoire. On stocke donc les plages autorisées, et le runtime
 * conclut par la négative. Un domaine contenant un caractère hors de ces plages est suspect
 * indépendamment de toute ressemblance.
 */
function parseAllowed(text: string): Array<[number, number]> {
  const ranges: Array<[number, number]> = [];

  for (const line of text.split('\n')) {
    const payload = line.split('#')[0]?.trim();
    if (payload === undefined || payload.length === 0) continue;

    const [rawRange, status] = payload.split(';').map((part) => part.trim());
    if (status !== 'Allowed' || rawRange === undefined) continue;

    const [start, end] = rawRange.split('..');
    if (start === undefined) continue;
    ranges.push([Number.parseInt(start, 16), Number.parseInt(end ?? start, 16)]);
  }

  return ranges.sort((a, b) => a[0] - b[0]);
}

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} a répondu ${response.status}`);
  return response.text();
}

async function main(): Promise<void> {
  const [confusablesText, statusText] = await Promise.all([
    fetchText(CONFUSABLES_URL),
    fetchText(STATUS_URL),
  ]);

  const version = /^# Version:\s*(.+)$/m.exec(confusablesText)?.[1]?.trim() ?? 'inconnue';
  const mappings = parseConfusables(confusablesText);

  const single = mappings.filter((mapping) => [...mapping.source].length === 1);
  const multi = mappings.filter((mapping) => [...mapping.source].length > 1);

  // Correspondances multi-caractères du §H.0, absentes de la table officielle : ce sont des
  // séquences de caractères ASCII parfaitement ordinaires qui, mises côte à côte, en imitent un
  // autre. Aucune table de confusabilité ne peut les contenir, elles se lisent à l'œil.
  const sequences: Array<[string, string]> = [
    ['rn', 'm'],
    ['cl', 'd'],
    ['vv', 'w'],
    ['nn', 'm'],
    ['ii', 'u'],
  ];

  const allowed = parseAllowed(statusText);

  const module = `// Généré par scripts/build-confusables.ts — ne pas modifier à la main.
// Sources : ${CONFUSABLES_URL}
//           ${STATUS_URL}
// Unicode ${version}, récupéré le ${new Date().toISOString().slice(0, 10)}.
//
// Données dérivées de l'Unicode Character Database (UTS #39), sous Unicode License v3.
// Copyright (c) 1991-2026 Unicode, Inc. All rights reserved.
// Distributed under the Terms of Use in https://www.unicode.org/copyright.html
// La licence exige que cette notice accompagne toute copie des données. Texte complet
// et notice intégrale dans NOTICE, à la racine.
//
// Élagué aux caractères dont le squelette tombe dans [a-z0-9.-] : le seul répertoire dans lequel
// un nom de domaine ou une marque peut être imité. ${single.length} entrées simples,
// ${multi.length} séquences issues de la table, ${sequences.length} séquences ajoutées (§H.0).

/** Un caractère trompeur vers son prototype. Base de l'algorithme du squelette (UTS #39 §4). */
export const CONFUSABLES: ReadonlyMap<string, string> = new Map(${stringify(
    single.map((mapping) => [mapping.source, mapping.target]),
  )});

/** Séquences de plusieurs caractères qui en imitent un autre : \`rn\` → \`m\`. */
export const CONFUSABLE_SEQUENCES: ReadonlyArray<readonly [string, string]> = ${stringify([
    ...multi.map((mapping) => [mapping.source, mapping.target] as [string, string]),
    ...sequences,
  ])};

/**
 * Plages de caractères qu'Unicode **autorise** dans un identifiant (IdentifierStatus.txt).
 * Tout ce qui n'y figure pas est « Restricted » : le fichier source ne liste pas le complément.
 */
export const ALLOWED_IDENTIFIER_RANGES: ReadonlyArray<readonly [number, number]> = ${stringify(allowed)};

export const UNICODE_VERSION = ${JSON.stringify(version)};
`;

  writeFileSync(OUTPUT, module, 'utf8');
  console.log(
    `écrit ${OUTPUT}\n  Unicode ${version} · ${single.length} caractères · ` +
      `${multi.length + sequences.length} séquences · ${allowed.length} plages autorisées`,
  );
}

function stringify(value: unknown): string {
  return JSON.stringify(value);
}

await main();
