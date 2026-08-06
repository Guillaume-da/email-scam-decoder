import { explanationFor } from '../core/knowledge/explanations';
import type { FindingSummary } from '../types/messages';

/**
 * Un signal, en quatre blocs (§8).
 *
 * L'ordre n'est pas arbitraire : les **valeurs réelles** viennent en premier, avant toute
 * explication. C'est ce qui distingue ce panneau d'un message d'alerte — l'utilisateur voit d'abord
 * ce qui se trouve dans son message, puis on lui explique pourquoi c'est un problème.
 */
export function FindingCard({ finding }: { finding: FindingSummary }) {
  const explanation = explanationFor(finding.ruleId);

  return (
    <article className="border-t border-slate-200 py-4 first:border-t-0 dark:border-slate-700">
      <h3 className="flex items-start gap-2 text-[15px] font-semibold leading-snug">
        {finding.isCritical && (
          <span
            className="mt-0.5 shrink-0 rounded bg-red-600 px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white"
            // Le symbole seul ne dit rien à un lecteur d'écran.
            aria-label="Signal critique"
          >
            critique
          </span>
        )}
        <span>{explanation?.title ?? finding.label}</span>
      </h3>

      {/* 1 — Ce qui a été détecté : les valeurs réelles, côte à côte. */}
      <dl className="mt-3 grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-[13px]">
        {finding.evidence.map((item) => (
          <div key={`${item.label}-${item.value}`} className="contents">
            <dt className="text-slate-500 dark:text-slate-400">{item.label}</dt>
            <dd className="break-all font-mono text-[12.5px]">{item.value}</dd>
          </div>
        ))}
      </dl>

      {explanation !== null && (
        <div className="mt-3 space-y-2 text-[13px] leading-relaxed">
          {/* 2 — La combine. */}
          <p>
            <span className="font-semibold">La combine : </span>
            {explanation.technique}
          </p>
          {/* 3 — Ce que cherche l'attaquant. */}
          <p>
            <span className="font-semibold">Ce qu’il cherche : </span>
            {explanation.goal}
          </p>
          {/* 4 — Une action concrète et sûre. */}
          <p className="rounded border-l-2 border-slate-400 bg-slate-50 py-1.5 pl-3 dark:border-slate-500 dark:bg-slate-800/60">
            <span className="font-semibold">À faire : </span>
            {explanation.advice}
          </p>
        </div>
      )}
    </article>
  );
}
