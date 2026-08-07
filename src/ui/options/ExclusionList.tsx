import { useId } from 'react';
import type { Exclusion } from '../../core/exclusions';
import type { Locale } from '../../core/knowledge/locale';
import { stringsFor } from '../strings';

/**
 * Les expéditeurs que l'utilisateur a marqués comme légitimes (§7).
 *
 * La liste est visible en clair, avec la date du geste, et chaque entrée se retire en un clic.
 * C'est la contrepartie du bouton de la bannière : une exclusion qu'on ne peut pas relire ni
 * défaire finit par masquer des messages sans que personne ne sache pourquoi.
 */
export function ExclusionList({
  exclusions,
  locale,
  onRemove,
}: {
  exclusions: readonly Exclusion[];
  locale: Locale;
  onRemove: (exclusion: Exclusion) => void;
}) {
  const strings = stringsFor(locale);
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="mt-10">
      <h2 id={headingId} className="text-[17px] font-semibold">
        {strings.options.exclusionsSection}
      </h2>
      <p className="mt-1 text-[13.5px] text-slate-600 dark:text-slate-400">
        {strings.options.exclusionsIntro}
      </p>

      {exclusions.length === 0 ? (
        <p className="mt-3 rounded border border-dashed border-slate-300 px-3 py-4 text-[13.5px] text-slate-500 dark:border-slate-600 dark:text-slate-400">
          {strings.options.exclusionsEmpty}
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-200 rounded border border-slate-200 dark:divide-slate-700 dark:border-slate-700">
          {exclusions.map((exclusion) => (
            <li
              key={`${exclusion.kind}:${exclusion.value}`}
              className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2"
            >
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11.5px] uppercase tracking-wide text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {exclusion.kind === 'address'
                  ? strings.options.exclusionsAddress
                  : strings.options.exclusionsDomain}
              </span>

              <span className="break-all font-mono text-[13px]">{exclusion.value}</span>

              <span className="text-[12px] text-slate-500 dark:text-slate-400">
                {strings.options.added(exclusion.addedAt)}
              </span>

              <button
                type="button"
                onClick={() => onRemove(exclusion)}
                aria-label={strings.options.removeLabel(exclusion.value)}
                className="ml-auto rounded border border-slate-300 px-2 py-1 text-[12.5px] outline-offset-2 hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800"
              >
                {strings.options.remove}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
