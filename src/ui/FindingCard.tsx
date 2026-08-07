import type { Locale } from '../core/knowledge/locale';
import type { FindingSummary } from '../types/messages';
import { stringsFor } from './strings';

/**
 * Un signal, en quatre blocs (§8).
 *
 * L'ordre n'est pas arbitraire : les **valeurs réelles** viennent en premier, avant toute
 * explication. C'est ce qui distingue ce panneau d'un message d'alerte — l'utilisateur voit d'abord
 * ce qui se trouve dans son message, puis on lui explique pourquoi c'est un problème.
 *
 * Aucun texte n'est écrit ici : les quatre blocs viennent de `core/knowledge` — par le message du
 * service worker, pas par un import (ADR 010) — et les intitulés de `ui/strings`. C'est la
 * condition posée par le §8 pour que la traduction ne touche pas au rendu.
 */
export function FindingCard({ finding, locale }: { finding: FindingSummary; locale: Locale }) {
  const explanation = finding.explanation?.[locale] ?? null;
  const strings = stringsFor(locale);

  return (
    <article className="border-t border-slate-200 py-4 first:border-t-0 dark:border-slate-700">
      <h3 className="flex items-start gap-2 text-[15px] font-semibold leading-snug">
        {finding.isCritical && (
          <span
            className="mt-0.5 shrink-0 rounded bg-red-600 px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white"
            // Le symbole seul ne dit rien à un lecteur d'écran.
            aria-label={strings.banner.criticalBadge}
          >
            {strings.banner.criticalBadge}
          </span>
        )}
        <span>{explanation?.title ?? finding.label[locale]}</span>
      </h3>

      {/*
        1 — Ce qui a été détecté : les valeurs réelles.

        Côte à côte quand la place le permet, l'une sous l'autre sinon. La grille à deux colonnes
        qui précédait donnait toute la largeur au libellé — « Caractères invisibles à l'écran » —
        et laissait à la valeur une colonne de quelques pixels, que `break-all` découpait ensuite
        caractère par caractère : le texte s'affichait à la verticale.
      */}
      <dl className="mt-3 space-y-1.5 text-[13px]">
        {finding.evidence.map((item) => (
          <div key={`${item.label}-${item.value}`} className="flex flex-wrap gap-x-3">
            <dt className="shrink-0 text-slate-500 dark:text-slate-400">{item.label}</dt>
            <dd className="min-w-0 flex-1 basis-56 break-words font-mono text-[12.5px]">
              {item.value}
            </dd>
          </div>
        ))}
      </dl>

      {explanation !== null && (
        <div className="mt-3 space-y-2 text-[13px] leading-relaxed">
          {/* 2 — La combine. */}
          <p>
            <span className="font-semibold">{strings.finding.technique}</span>
            {explanation.technique}
          </p>
          {/* 3 — Ce que cherche l'attaquant. */}
          <p>
            <span className="font-semibold">{strings.finding.goal}</span>
            {explanation.goal}
          </p>
          {/* 4 — Une action concrète et sûre. */}
          <p className="rounded border-l-2 border-slate-400 bg-slate-50 py-1.5 pl-3 dark:border-slate-500 dark:bg-slate-800/60">
            <span className="font-semibold">{strings.finding.advice}</span>
            {explanation.advice}
          </p>
        </div>
      )}
    </article>
  );
}
