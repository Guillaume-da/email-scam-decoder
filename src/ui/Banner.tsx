import type { Locale } from '../core/knowledge/locale';
import type { AssessmentSummary, ParseSummary } from '../types/messages';
import { styleFor, textFor } from './levels';
import { stringsFor } from './strings';

/**
 * État de l'analyse, du point de vue de l'interface.
 *
 * `loading` existe parce que la récupération du message brut coûte ~250 ms de réseau, mesurés en
 * phase 0. L'interface ne peut pas attendre ce délai pour apparaître : elle se monte tout de suite
 * dans un état neutre, puis se remplit. Voir ADR 001.
 */
export type BannerState =
  | { status: 'loading' }
  | { status: 'unavailable'; reason: string }
  | { status: 'ready'; summary: ParseSummary; assessment: AssessmentSummary };

export type BannerProps = {
  state: BannerState;
  locale: Locale;
  /** Le volet est-il ouvert ? La pastille est son bouton, elle doit le dire. */
  open?: boolean;
  /** Ouvre ou ferme le volet. Absent : la pastille n'est plus un bouton, juste un état. */
  onToggle?: () => void;
};

/**
 * La pastille, dans l'en-tête du message.
 *
 * C'est tout ce qui reste dans le fil du courrier : une ligne qui dit qu'il y a quelque chose à
 * lire, et où le lire. Le diagnostic lui-même vit dans le volet (ADR 016).
 *
 * Elle garde les états transitoires — analyse en cours, en-têtes indisponibles, expéditeur exclu —
 * parce qu'aucun d'eux ne justifie d'ouvrir un volet : il n'y aurait rien à y détailler.
 */
export function Banner({ state, locale, open = false, onToggle }: BannerProps) {
  const strings = stringsFor(locale);

  if (state.status === 'loading') {
    return (
      <Shell locale={locale} live>
        <span className="text-[13px] text-quill-700 dark:text-quill-300">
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
          <p className="text-quill-700 dark:text-quill-300">
            {state.reason} {strings.banner.unavailableSuffix}
          </p>
        </div>
      </Shell>
    );
  }

  const { assessment } = state;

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
          <p className="text-quill-700 dark:text-quill-300">{strings.banner.excludedBody}</p>
        </div>
      </Shell>
    );
  }

  const level = styleFor(assessment.level);
  const text = textFor(assessment.level, locale);
  const label = strings.panel.pillLabel(text.label, assessment.findings.length);

  if (onToggle === undefined) {
    // Le §2.3 veut qu'aucune action ne soit proposée à vide : sans commande de volet, pas de bouton.
    return (
      <Shell locale={locale}>
        <span className="flex items-center gap-3 text-[13.5px] font-medium">
          <Dot className={level.dot} />
          {label}
        </span>
      </Shell>
    );
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="ml-[100px] flex w-fit items-center gap-3 rounded-xl border border-sand-300 bg-white px-4 py-2.5 text-left shadow-[0_1px_2px_rgba(28,27,25,0.05)] outline-offset-2 hover:border-sand-400 dark:border-night-300 dark:bg-night-50 dark:hover:border-night-400"
    >
      <Dot className={level.dot} />
      <span className="text-[13.5px] font-medium">{label}</span>
      <span className="font-mono text-[11.5px] text-advice-label dark:text-sand-300">
        {open ? strings.banner.collapse : strings.panel.open}
      </span>
    </button>
  );
}

/** Le point de niveau, avec son halo. Décoratif : le libellé qui suit porte l'information. */
function Dot({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`h-2 w-2 shrink-0 rounded-full ring-4 ring-black/5 dark:ring-white/10 ${className}`}
    />
  );
}

/** Coquille commune aux états qui n'ouvrent pas de volet : même gabarit, pour éviter les sauts. */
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
      className="w-fit max-w-full rounded-xl border border-sand-300 bg-white px-4 py-2.5 dark:border-night-300 dark:bg-night-50"
      aria-label={stringsFor(locale).banner.region}
      {...(live === true ? { 'aria-live': 'polite' as const } : {})}
    >
      {children}
    </section>
  );
}
