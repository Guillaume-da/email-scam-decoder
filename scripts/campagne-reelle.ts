/**
 * Campagne anti-faux-positifs sur du courrier réel — en lot plutôt qu'en une semaine de console.
 *
 * L'ADR 011 décrit la procédure : lire son courrier pendant une semaine, relever chaque message
 * légitime classé `Suspect` ou `Danger`, écrire la fixture **avant** de toucher à une règle,
 * corriger la cause et jamais le symptôme. L'étape coûteuse est le relevé — elle supposait de
 * regarder la console message après message.
 *
 * Ce script fait le relevé d'un coup sur un dossier de `.eml` enregistrés depuis le webmail. Il
 * rejoue exactement la boucle du service worker : analyser d'abord, apprendre ensuite, sur un carnet
 * de contacts qui se remplit dans l'ordre chronologique — sans quoi `G1` (« premier contact »)
 * partirait sur chaque message et le relevé ne vaudrait rien.
 *
 * Usage :
 *   npx tsx scripts/campagne-reelle.ts <dossier> [--evidence] [--tout]
 *
 *   --evidence  affiche les preuves de chaque signal. Elles contiennent de vraies adresses et de
 *               vrais liens : à n'employer que pour diagnostiquer, jamais à recopier dans un ticket.
 *   --tout      affiche aussi les messages classés `aucun` et `prudence`.
 *
 * Le script **lit** les fichiers et n'écrit rien. Le dossier doit vivre hors du dépôt : du courrier
 * réel n'a rien à faire dans un historique git, et `tests/fixtures/README.md` décrit l'anonymisation
 * à appliquer avant qu'un message n'y entre.
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import type { ContactBook } from '../src/core/contact-book';
import { EMPTY_BOOK, contextFor, learnedBook } from '../src/core/contact-book';
import { analyzeEmail } from '../src/core/engine';
import { parseEmail } from '../src/core/parsing/parse-email';

const REPO = resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const showEvidence = args.includes('--evidence');
const showAll = args.includes('--tout');
const target = args.find((arg) => !arg.startsWith('--'));

if (target === undefined) {
  console.error('usage : npx tsx scripts/campagne-reelle.ts <dossier> [--evidence] [--tout]');
  process.exit(2);
}

const directory = resolve(target);
if (!statSync(directory).isDirectory()) {
  console.error(`${directory} n'est pas un dossier.`);
  process.exit(2);
}
if (!relative(REPO, directory).startsWith('..')) {
  // Un garde-fou, pas une politesse : le corpus versionné n'accepte que du courrier anonymisé.
  console.error(
    `Refus : ${directory} est dans le dépôt. Le courrier réel se garde ailleurs — voir\n` +
      "tests/fixtures/README.md, section anonymisation, avant d'en faire une fixture.",
  );
  process.exit(2);
}

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? walk(join(dir, entry.name))
      : /\.eml$/i.test(entry.name)
        ? [join(dir, entry.name)]
        : [],
  );
}

const files = walk(directory);
if (files.length === 0) {
  console.error(`Aucun fichier .eml sous ${directory}.`);
  process.exit(1);
}

type Row = {
  file: string;
  level: string;
  score: number;
  ruleIds: string[];
  date: number;
  evidence: string[];
};

/** Analyse d'abord, apprentissage ensuite — l'ordre du service worker, et il n'est pas anodin. */
const rows: Row[] = [];
let book: ContactBook = EMPTY_BOOK;
let failed = 0;

const parsed = [];
for (const file of files) {
  const buffer = readFileSync(file);
  try {
    parsed.push({
      file,
      email: await parseEmail(
        buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength),
      ),
    });
  } catch (cause) {
    failed += 1;
    console.error(`illisible : ${relative(directory, file)} — ${String(cause).slice(0, 120)}`);
  }
}

// L'ordre chronologique reproduit la façon dont le carnet se remplit réellement. Trier autrement
// ferait dire à `G1` n'importe quoi.
parsed.sort((a, b) => (a.email.date ?? 0) - (b.email.date ?? 0));

for (const { file, email } of parsed) {
  const outcome = analyzeEmail(email, contextFor(email, book));
  rows.push({
    file: relative(directory, file),
    level: outcome.level,
    score: outcome.score,
    ruleIds: outcome.findings.map((finding) => finding.ruleId),
    date: email.date ?? 0,
    evidence: outcome.findings.flatMap((finding) =>
      finding.evidence.map((item) => `${finding.ruleId} · ${item.label} : ${item.value}`),
    ),
  });

  const next = learnedBook(email, outcome.level, book);
  if (next !== null) book = next;
}

const counts = new Map<string, number>();
for (const row of rows) counts.set(row.level, (counts.get(row.level) ?? 0) + 1);

console.log(`\n${rows.length} message(s) analysé(s)${failed > 0 ? `, ${failed} illisible(s)` : ''}`);
console.log(
  ['aucun', 'prudence', 'suspect', 'danger']
    .map((level) => `${level} ${counts.get(level) ?? 0}`)
    .join(' · '),
);
console.log(`carnet appris : ${book.contacts.length} contact(s), ${book.domains.length} domaine(s)`);

/**
 * Les candidats faux positifs d'abord, du pire au moins grave.
 *
 * Le contrat du corpus dit qu'aucun message légitime ne doit dépasser `prudence` : tout ce qui
 * apparaît ici est, par construction, un message à instruire — soit la règle a raison et le message
 * n'est pas si légitime, soit elle a tort et il faut une fixture.
 */
const flagged = rows.filter((row) => row.level === 'suspect' || row.level === 'danger');
const listed = showAll ? [...rows].sort((a, b) => b.score - a.score) : flagged;

console.log(
  flagged.length === 0
    ? '\nAucun message au-dessus de prudence.'
    : `\n${flagged.length} message(s) au-dessus de prudence — à instruire :`,
);

for (const row of [...listed].sort((a, b) => b.score - a.score)) {
  console.log(
    `\n  ${row.level.toUpperCase().padEnd(8)} ${String(row.score).padStart(3)}  ${row.file}`,
  );
  console.log(`    ${row.ruleIds.join(', ') || 'aucun signal'}`);
  if (showEvidence) for (const line of row.evidence) console.log(`      ${line}`);
}

console.log(
  '\nPour chacun : écrire la fixture anonymisée AVANT de toucher à une règle, puis corriger la\n' +
    'cause — bug de comparaison, domaine manquant, poids trop élevé — dans cet ordre (ADR 011).',
);
