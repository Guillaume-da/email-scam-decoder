import { useId, useState } from 'react';
import type { Locale } from '../../core/knowledge/locale';
import { stringsFor } from '../strings';

type Status = 'idle' | 'confirming' | 'busy' | 'done' | 'failed';

/**
 * Effacement des données locales (§2.3 pris au sérieux).
 *
 * Jusqu'ici la seule voie complète était la désinstallation : on demandait à qui veut retirer ses
 * données de renoncer d'abord à l'outil. Une politique de confidentialité qui annonce un moyen
 * d'effacement doit pouvoir le montrer.
 *
 * Confirmation en deux temps, sans `window.confirm` : la page d'options s'affiche dans un onglet
 * plein, et une boîte native y est plus facile à valider par réflexe que deux boutons qui changent
 * de place. L'action est destructrice et sans retour — elle mérite qu'on la lise.
 */
export function EraseData({ locale, onErase }: { locale: Locale; onErase: () => Promise<void> }) {
  const strings = stringsFor(locale);
  const headingId = useId();
  const [status, setStatus] = useState<Status>('idle');

  const erase = (): void => {
    setStatus('busy');
    void onErase().then(
      () => setStatus('done'),
      () => setStatus('failed'),
    );
  };

  return (
    <section aria-labelledby={headingId} className="mt-10">
      <h2 id={headingId} className="text-[17px] font-semibold">
        {strings.options.eraseSection}
      </h2>
      <p className="mt-1 text-[13.5px] text-slate-600 dark:text-slate-400">
        {strings.options.eraseIntro}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {status === 'confirming' ? (
          <>
            <button
              type="button"
              onClick={erase}
              className="rounded border border-alert-dot bg-alert-dot px-3 py-1.5 text-[13px] font-medium text-white outline-offset-2 hover:opacity-90"
            >
              {strings.options.eraseConfirm}
            </button>
            <button
              type="button"
              onClick={() => setStatus('idle')}
              className="rounded border border-slate-300 px-3 py-1.5 text-[13px] outline-offset-2 hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800"
            >
              {strings.options.eraseCancel}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setStatus('confirming')}
            disabled={status === 'busy'}
            className="rounded border border-alert-dot px-3 py-1.5 text-[13px] text-alert-text outline-offset-2 hover:bg-alert-bg disabled:opacity-60 dark:text-level-suspect dark:hover:bg-night-300"
          >
            {status === 'busy' ? strings.options.eraseBusy : strings.options.erase}
          </button>
        )}
      </div>

      {/* `role="status"` : l'effacement ne change rien de visible à l'écran, un lecteur d'écran
          n'aurait autrement aucun moyen de savoir qu'il a eu lieu. */}
      {(status === 'done' || status === 'failed') && (
        <p
          role="status"
          className={`mt-2 text-[13px] ${
            status === 'done' ? 'text-slate-600 dark:text-slate-400' : 'text-alert-text'
          }`}
        >
          {status === 'done' ? strings.options.eraseDone : strings.options.eraseFailed}
        </p>
      )}
    </section>
  );
}
