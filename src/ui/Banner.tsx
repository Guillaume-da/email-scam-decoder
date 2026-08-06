import { useId, useState } from 'react';
import type { AssessmentSummary, ParseSummary } from '../types/messages';
import { FindingCard } from './FindingCard';
import { TechnicalDetails } from './TechnicalDetails';
import { styleFor, summarizeCount } from './levels';

/**
 * État de l'analyse, du point de vue de l'interface.
 *
 * `loading` existe parce que la récupération du message brut coûte ~250 ms de réseau, mesurés en
 * phase 0. La bannière ne peut pas attendre ce délai pour apparaître : elle se monte tout de suite
 * dans un état neutre, puis se remplit. Voir ADR 001.
 */
export type BannerState =
  | { status: 'loading' }
  | { status: 'unavailable'; reason: string }
  | { status: 'ready'; summary: ParseSummary; assessment: AssessmentSummary };

export function Banner({ state }: { state: BannerState }) {
  const [expanded, setExpanded] = useState(false);
  const panelId = useId();

  if (state.status === 'loading') {
    return (
      <Shell tone="neutral" live>
        <span className="text-[13px] text-slate-600 dark:text-slate-300">Analyse en cours…</span>
      </Shell>
    );
  }

  if (state.status === 'unavailable') {
    // Jamais de dégradation muette : sans les en-têtes, on ne dit rien du message (§2.2).
    return (
      <Shell tone="neutral" live>
        <div className="text-[13px]">
          <p className="font-medium">En-têtes indisponibles — message non analysé</p>
          <p className="text-slate-600 dark:text-slate-300">
            {state.reason} Aucune conclusion ne peut être tirée de ce message.
          </p>
        </div>
      </Shell>
    );
  }

  const { assessment, summary } = state;
  const style = styleFor(assessment.level);
  const critical = assessment.findings.filter((finding) => finding.isCritical).length;

  return (
    <section
      className={`my-2 rounded-lg border ${style.banner}`}
      aria-label="Analyse des signaux de fraude"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
        <span className={`rounded px-2 py-0.5 text-[12px] font-bold uppercase tracking-wide ${style.chip}`}>
          {style.label}
        </span>

        <span className="text-[13px]">
          {summarizeCount(assessment.findings.length, critical)}
          {style.caption.length > 0 && (
            <span className="text-slate-600 dark:text-slate-300"> · {style.caption}</span>
          )}
        </span>

        {assessment.findings.length > 0 && (
          <button
            type="button"
            onClick={() => setExpanded((open) => !open)}
            aria-expanded={expanded}
            aria-controls={panelId}
            className="ml-auto rounded border border-current/30 px-2 py-1 text-[12.5px] font-medium outline-offset-2 hover:bg-black/5 dark:hover:bg-white/10"
          >
            {expanded ? 'Replier' : 'Voir le détail'}
          </button>
        )}
      </div>

      {expanded && (
        <div id={panelId} className="border-t border-current/20 px-3 pb-3">
          {assessment.findings.map((finding) => (
            <FindingCard key={`${finding.ruleId}-${finding.evidence[0]?.value ?? ''}`} finding={finding} />
          ))}
          <TechnicalDetails summary={summary} assessment={assessment} />
        </div>
      )}
    </section>
  );
}

/** Coquille commune aux états transitoires : même gabarit, pour éviter que la page ne saute. */
function Shell({
  tone,
  live,
  children,
}: {
  tone: 'neutral';
  live?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      className={`my-2 rounded-lg border px-3 py-2 ${styleFor(tone === 'neutral' ? 'aucun' : tone).banner}`}
      aria-label="Analyse des signaux de fraude"
      {...(live === true ? { 'aria-live': 'polite' as const } : {})}
    >
      {children}
    </section>
  );
}
