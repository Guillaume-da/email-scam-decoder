import { useId, useState } from 'react';
import { explanationFor } from '../../core/knowledge/explanations';
import type { Locale } from '../../core/knowledge/locale';
import { CATALOG, CATEGORY_LABELS, STATUS_LABELS } from '../../core/rules/catalog';
import type { CatalogEntry } from '../../core/rules/catalog';
import type { RuleCategory } from '../../types/finding';
import { stringsFor } from '../strings';

/**
 * Glossaire complet — le volet pédagogique autonome de l'extension (§8).
 *
 * Il liste **tout** le catalogue, y compris les règles non implémentées : le §6 les décrit comme
 * des combines qui existent, et les masquer laisserait croire qu'elles n'existent pas. Leur statut
 * est affiché plutôt que deviné.
 *
 * Aucun texte n'est écrit ici. Les fiches viennent de `core/knowledge`, exactement celles que la
 * bannière affiche en contexte : ce que l'utilisateur lit ici est ce qu'il relira sur un message.
 *
 * `initialQuery` n'existe que pour le rendu statique des captures (`scripts/build-screenshots.ts`),
 * qui doit montrer le filtrage à l'œuvre alors qu'aucun événement de saisie ne peut être joué. La
 * page d'options ne le passe pas : le glossaire s'y ouvre sans filtre.
 */
export function Glossary({ locale, initialQuery = '' }: { locale: Locale; initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const strings = stringsFor(locale);
  const headingId = useId();
  const searchId = useId();

  const matching = CATALOG.filter((entry) => matches(entry, query, locale));
  const categories = [...new Set(CATALOG.map((entry) => entry.category))];

  return (
    <section aria-labelledby={headingId} className="mt-10">
      <h2 id={headingId} className="text-[17px] font-semibold">
        {strings.options.glossarySection}
      </h2>
      <p className="mt-1 text-[13.5px] text-slate-600 dark:text-slate-400">
        {strings.options.glossaryIntro}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <label htmlFor={searchId} className="text-[13.5px] font-medium">
          {strings.options.search}
        </label>
        <input
          id={searchId}
          type="search"
          value={query}
          onChange={(event) => setQuery((event.target as HTMLInputElement).value)}
          placeholder={strings.options.searchPlaceholder}
          className="min-w-[16rem] flex-1 rounded border border-slate-300 px-2.5 py-1.5 text-[13.5px] outline-offset-2 dark:border-slate-600 dark:bg-slate-900"
        />
        <span className="text-[12.5px] text-slate-500 dark:text-slate-400">
          {strings.options.ruleCount(matching.length, CATALOG.length)}
        </span>
      </div>

      {matching.length === 0 ? (
        <p className="mt-4 text-[13.5px] text-slate-500 dark:text-slate-400">
          {strings.options.noMatch}
        </p>
      ) : (
        categories.map((category) => {
          const entries = matching.filter((entry) => entry.category === category);
          if (entries.length === 0) return null;
          return (
            <CategorySection
              key={category}
              category={category}
              entries={entries}
              locale={locale}
            />
          );
        })
      )}
    </section>
  );
}

function CategorySection({
  category,
  entries,
  locale,
}: {
  category: RuleCategory;
  entries: readonly CatalogEntry[];
  locale: Locale;
}) {
  return (
    <div className="mt-6">
      <h3 className="border-b border-slate-200 pb-1 text-[14px] font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-700 dark:text-slate-400">
        {CATEGORY_LABELS[category][locale]}
      </h3>

      <div className="mt-3 space-y-4">
        {entries.map((entry) => (
          <GlossaryEntry key={entry.id} entry={entry} locale={locale} />
        ))}
      </div>
    </div>
  );
}

function GlossaryEntry({ entry, locale }: { entry: CatalogEntry; locale: Locale }) {
  const explanation = explanationFor(entry.id, locale);
  const strings = stringsFor(locale);

  return (
    <article className="rounded border border-slate-200 px-3 py-3 dark:border-slate-700">
      <h4 className="flex flex-wrap items-center gap-2 text-[14.5px] font-semibold">
        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[12px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          {entry.id}
        </span>
        <span>{explanation?.title ?? entry.label[locale]}</span>
        {entry.status !== 'implemented' && (
          <span className="rounded border border-slate-300 px-1.5 py-0.5 text-[11.5px] uppercase tracking-wide text-slate-500 dark:border-slate-600 dark:text-slate-400">
            {STATUS_LABELS[entry.status][locale]}
          </span>
        )}
      </h4>

      {explanation === null ? (
        // Une règle du catalogue sans fiche : on affiche son libellé, jamais une explication vide.
        <p className="mt-2 text-[13.5px] text-slate-600 dark:text-slate-400">
          {entry.label[locale]}
        </p>
      ) : (
        <div className="mt-2 space-y-1.5 text-[13.5px] leading-relaxed">
          <p>
            <span className="font-semibold">{strings.finding.technique}</span>
            {explanation.technique}
          </p>
          <p>
            <span className="font-semibold">{strings.finding.goal}</span>
            {explanation.goal}
          </p>
          <p className="rounded border-l-2 border-slate-400 bg-slate-50 py-1.5 pl-3 dark:border-slate-500 dark:bg-slate-800/60">
            <span className="font-semibold">{strings.finding.advice}</span>
            {explanation.advice}
          </p>
        </div>
      )}
    </article>
  );
}

/** La recherche porte sur l'identifiant, le libellé et le texte de la fiche — pas seulement le titre. */
function matches(entry: CatalogEntry, query: string, locale: Locale): boolean {
  const needle = query.trim().toLowerCase();
  if (needle.length === 0) return true;

  const explanation = explanationFor(entry.id, locale);
  const haystack = [
    entry.id,
    entry.label[locale],
    explanation?.title ?? '',
    explanation?.technique ?? '',
    explanation?.goal ?? '',
    explanation?.advice ?? '',
  ]
    .join(' ')
    .toLowerCase();

  return haystack.includes(needle);
}
