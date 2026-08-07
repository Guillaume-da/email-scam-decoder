import { useId, useState } from 'react';
import type { Locale } from '../core/knowledge/locale';
import type { AssessmentSummary, ParseSummary } from '../types/messages';
import { FindingCard } from './FindingCard';
import { TechnicalDetails } from './TechnicalDetails';
import { styleFor, textFor } from './levels';
import { stringsFor } from './strings';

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

export type BannerProps = {
  state: BannerState;
  locale: Locale;
  /** Marque l'expéditeur comme légitime (§7). Absent tant qu'aucune adresse n'est connue. */
  onMarkLegitimate?: (address: string) => void;
};

export function Banner({ state, locale, onMarkLegitimate }: BannerProps) {
  const [expanded, setExpanded] = useState(false);
  const panelId = useId();
  const strings = stringsFor(locale);

  if (state.status === 'loading') {
    return (
      <Shell locale={locale} live>
        <span className="text-[13px] text-slate-600 dark:text-slate-300">
          {strings.banner.analyzing}
        </span>
      </Shell>
    );
  }

  if (state.status === 'unavailable') {
    // Jamais de dégradation muette : sans les en-têtes, on ne dit rien du message (§2.2).
    return (
      <Shell locale={locale} live>
        <div className="text-[13px]">
          <p className="font-medium">{strings.banner.unavailableTitle}</p>
          <p className="text-slate-600 dark:text-slate-300">
            {state.reason} {strings.banner.unavailableSuffix}
          </p>
        </div>
      </Shell>
    );
  }

  const { assessment, summary } = state;

  /**
   * Exclu : on ne dit **pas** « aucun signal détecté ».
   *
   * Le message n'a pas été analysé, à la demande de l'utilisateur. Afficher le vocabulaire de
   * l'analyse ici reviendrait à affirmer quelque chose de ce message, ce que le §2.2 interdit.
   */
  if (assessment.excluded) {
    return (
      <Shell locale={locale}>
        <div className="text-[13px]">
          <p className="font-medium">{strings.banner.excludedTitle}</p>
          <p className="text-slate-600 dark:text-slate-300">{strings.banner.excludedBody}</p>
        </div>
      </Shell>
    );
  }

  const style = styleFor(assessment.level);
  const text = textFor(assessment.level, locale);
  const critical = assessment.findings.filter((finding) => finding.isCritical).length;
  const sender = summary.fromAddress;

  return (
    // La marge verticale vient de l'hôte, pas d'ici : la cumuler doublerait l'espace autour.
    <section className={`rounded-lg border ${style.banner}`} aria-label={strings.banner.region}>
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 px-2.5 py-1.5">
        <span
          className={`rounded px-2 py-0.5 text-[12px] font-bold uppercase tracking-wide ${style.chip}`}
        >
          {text.label}
        </span>

        {/*
          Sans signal, le décompte répéterait le niveau : « AUCUN SIGNAL DÉTECTÉ · aucun signal ».
          La pastille dit déjà ce qu'il y a à dire ; il ne reste que la précision qui compte, à
          savoir que l'absence de signal ne vaut pas quitus (§2.2).
        */}
        <span className="text-[13px]">
          {assessment.findings.length > 0 && (
            <span>{strings.banner.count(assessment.findings.length, critical)}</span>
          )}
          {text.caption.length > 0 && (
            <span className="text-slate-600 dark:text-slate-300">
              {assessment.findings.length > 0 ? ' · ' : ''}
              {text.caption}
            </span>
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
            {expanded ? strings.banner.collapse : strings.banner.expand}
          </button>
        )}
      </div>

      {expanded && (
        <div id={panelId} className="border-t border-current/20 px-3 pb-3">
          {/*
            « Ce message est légitime » (§7), en tête de panneau.
            Il était placé après les explications, pour qu'on décide après avoir lu. À l'usage,
            cela obligeait à parcourir tout le détail pour écarter un message qu'on avait déjà
            reconnu — et c'est justement sur ceux-là qu'on ne lit pas le détail. L'exclusion reste
            réversible depuis la page d'options.
          */}
          {onMarkLegitimate !== undefined && sender !== null && (
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 pt-2.5">
              <button
                type="button"
                onClick={() => onMarkLegitimate(sender)}
                className="rounded border border-current/30 px-2 py-1 text-[12.5px] font-medium outline-offset-2 hover:bg-black/5 dark:hover:bg-white/10"
              >
                {strings.banner.markLegitimate}
              </button>
              <span className="text-[12px] text-slate-600 dark:text-slate-300">
                {strings.banner.markLegitimateHint}
              </span>
            </div>
          )}

          {assessment.findings.map((finding) => (
            <FindingCard
              key={`${finding.ruleId}-${finding.evidence[0]?.value ?? ''}`}
              finding={finding}
              locale={locale}
            />
          ))}

          <TechnicalDetails summary={summary} assessment={assessment} locale={locale} />
        </div>
      )}
    </section>
  );
}

/** Coquille commune aux états transitoires : même gabarit, pour éviter que la page ne saute. */
function Shell({
  locale,
  live,
  children,
}: {
  locale: Locale;
  live?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      className={`rounded-lg border px-2.5 py-1.5 ${styleFor('aucun').banner}`}
      aria-label={stringsFor(locale).banner.region}
      {...(live === true ? { 'aria-live': 'polite' as const } : {})}
    >
      {children}
    </section>
  );
}
