import type { Locale } from '../../core/knowledge/locale';
import type { FindingSummary } from '../../types/messages';
import { stringsFor } from '../strings';

/** Au-delà, la valeur est repliée sous un disque : une URL de suivi fait deux cents caractères. */
const INLINE_VALUE_LENGTH = 88;

/**
 * Le détail d'un signal, en quatre blocs (§8).
 *
 * L'ordre n'est pas arbitraire : les **valeurs réelles** viennent en premier, avant toute
 * explication. C'est ce qui distingue ce volet d'un message d'alerte — l'utilisateur voit d'abord
 * ce qui se trouve dans son message, puis on lui explique pourquoi c'est un problème.
 *
 * Aucun texte pédagogique n'est écrit ici : les quatre blocs viennent de `core/knowledge` — portés
 * par le message du service worker, pas par un import (ADR 010) — et les intitulés de `ui/strings`.
 * C'est la condition posée par le §8 pour que la traduction ne touche pas au rendu.
 */
export function SignalDetail({
  finding,
  panelId,
  tabId,
  locale,
}: {
  finding: FindingSummary;
  panelId: string;
  tabId: string;
  locale: Locale;
}) {
  const strings = stringsFor(locale);
  const explanation = finding.explanation?.[locale] ?? null;

  return (
    <div
      role="tabpanel"
      id={panelId}
      aria-labelledby={tabId}
      tabIndex={0}
      className="flex flex-col gap-5 outline-offset-2"
    >
      <div className="flex flex-col gap-2">
        <h3 className="flex items-start gap-2 text-[15px] font-semibold leading-snug">
          {finding.isCritical && (
            <span
              className="mt-0.5 shrink-0 rounded bg-alert-dot px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em] text-white"
              // Le symbole seul ne dit rien à un lecteur d'écran.
              aria-label={strings.banner.criticalBadge}
            >
              {strings.banner.criticalBadge}
            </span>
          )}
          <span>{explanation?.title ?? finding.label[locale]}</span>
        </h3>
      </div>

      {/* 1 — Ce qui a été détecté : les valeurs réelles, telles qu'elles sont dans le message. */}
      {finding.evidence.length > 0 && (
        <section className="flex flex-col gap-2">
          <Heading>{strings.panel.evidence}</Heading>
          <dl className="flex flex-col gap-3 rounded-xl border border-sand-200 bg-white p-4 dark:border-night-300 dark:bg-night-50">
            {finding.evidence.map((item) => (
              <div key={`${item.label}-${item.value}`} className="flex flex-col gap-1">
                <dt className="text-[11.5px] text-quill-500 dark:text-quill-300">{item.label}</dt>
                <dd className="min-w-0 break-words font-mono text-[12.5px]">
                  {item.value.length <= INLINE_VALUE_LENGTH ? (
                    item.value
                  ) : (
                    /*
                      Une URL de suivi mesure deux cents caractères et pousse le reste du détail
                      hors de l'écran. Le début suffit à reconnaître la destination ; le reste est
                      là pour qui vérifie, et il reste copiable une fois déplié.
                    */
                    <details>
                      <summary className="dc-summary cursor-pointer list-none font-sans text-[12px] text-quill-700 outline-offset-2 dark:text-quill-300">
                        {item.value.slice(0, INLINE_VALUE_LENGTH)}…{' '}
                        <span className="underline">{strings.panel.fullLink}</span>
                      </summary>
                      <span className="mt-2 block leading-relaxed text-quill-700 dark:text-quill-300">
                        {item.value}
                      </span>
                    </details>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {explanation !== null && (
        <>
          {/* 2 — La combine. */}
          <section className="flex flex-col gap-1.5">
            <Heading>{strings.panel.technique}</Heading>
            <p className="text-[14px] leading-relaxed">{explanation.technique}</p>
          </section>

          {/* 3 — Ce que cherche l'attaquant. */}
          <section className="flex flex-col gap-1.5">
            <Heading>{strings.panel.goal}</Heading>
            <p className="text-[14px] leading-relaxed">{explanation.goal}</p>
          </section>

          {/* 4 — Une action concrète et sûre, détachée du reste : c'est ce qu'on emporte. */}
          <section className="flex flex-col gap-1.5 rounded-xl border border-advice-line bg-advice-bg px-4 py-3 dark:border-night-400 dark:bg-night-200">
            <Heading className="text-advice-label dark:text-sand-300">
              {strings.panel.advice}
            </Heading>
            <p className="text-[13.5px] leading-relaxed text-advice-text dark:text-sand-100">
              {explanation.advice}
            </p>
          </section>
        </>
      )}
    </div>
  );
}

/** Sur-titre de bloc : capitales, chasse fixe, discret. Le contenu porte le poids, pas le titre. */
function Heading({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={`font-mono text-[10.5px] tracking-[0.08em] text-quill-500 dark:text-quill-300 ${className}`}
    >
      {children}
    </span>
  );
}
