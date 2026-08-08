import { useId, useRef, useState } from 'react';
import { MAX_IMPORT_BYTES, inspectEmlBytes } from '../../core/message-source/eml-import';
import type { ImportRejection } from '../../core/message-source/eml-import';
import type { Locale } from '../../core/knowledge/locale';
import { stringsFor } from '../strings';

/**
 * Dépôt d'un fichier `.eml` (ADR 019).
 *
 * Ce que le composant n'est pas : la prise en charge d'un second webmail. Rien n'est surveillé,
 * aucune boîte n'est lue — c'est un examen ponctuel sur un fichier que l'utilisateur a exporté
 * lui-même. Les textes le disent, parce que quelqu'un qui croirait son courrier analysé
 * automatiquement serait moins prudent qu'avant d'installer l'extension.
 *
 * Le composant lit le fichier et le refuse s'il y a lieu ; c'est la page qui parle au service
 * worker. Cette séparation le laisse rendre sans navigateur, donc testable comme le reste de
 * l'interface.
 */

type Status = { kind: 'idle' } | { kind: 'busy' } | { kind: 'rejected'; reason: ImportRejection } | { kind: 'failed' };

export function EmlImport({
  locale,
  onSubmit,
  analyzed,
}: {
  locale: Locale;
  /** Transmet le brut à l'analyse. Rejette si le service worker n'a pas répondu. */
  onSubmit: (binary: string) => Promise<void>;
  /** Un résultat est affiché : l'invite devient « examiner un autre message ». */
  analyzed: boolean;
}) {
  const strings = stringsFor(locale);
  const headingId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  async function accept(file: File | undefined): Promise<void> {
    if (file === undefined) return;
    setStatus({ kind: 'busy' });

    let bytes: Uint8Array;
    try {
      bytes = new Uint8Array(await file.arrayBuffer());
    } catch {
      setStatus({ kind: 'failed' });
      return;
    }

    // Examiné avant d'être envoyé : sans cela, déposer un PDF produirait « le message n'a pas pu
    // être lu », qui se lit comme une panne de l'extension et non comme une erreur de fichier.
    const inspection = inspectEmlBytes(bytes);
    if (!inspection.ok) {
      setStatus({ kind: 'rejected', reason: inspection.reason });
      return;
    }

    try {
      await onSubmit(inspection.binary);
      setStatus({ kind: 'idle' });
    } catch {
      setStatus({ kind: 'failed' });
    }
  }

  const message =
    status.kind === 'rejected'
      ? {
          empty: strings.options.importEmpty,
          'too-large': strings.options.importTooLarge(Math.round(MAX_IMPORT_BYTES / (1024 * 1024))),
          'not-a-message': strings.options.importNotAMessage,
        }[status.reason]
      : status.kind === 'failed'
        ? strings.options.importFailed
        : null;

  return (
    <section aria-labelledby={headingId} className="mt-10">
      <h2 id={headingId} className="text-[17px] font-semibold">
        {strings.options.importSection}
      </h2>
      <p className="mt-1 text-[13.5px] text-slate-600 dark:text-slate-400">
        {strings.options.importIntro}
      </p>

      {/*
        La zone entière accepte le dépôt, pas seulement le bouton : c'est le geste attendu, et une
        cible de la taille d'un bouton le rendrait pénible. Le bouton reste, parce que le
        glisser-déposer n'est ni accessible au clavier ni disponible partout.
      */}
      <div
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          void accept(event.dataTransfer.files[0]);
        }}
        className="mt-3 flex flex-wrap items-center gap-3 rounded border border-dashed border-slate-300 px-4 py-4 dark:border-slate-600"
      >
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={status.kind === 'busy'}
          className="rounded border border-slate-300 px-3 py-1.5 text-[13px] outline-offset-2 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-600 dark:hover:bg-slate-800"
        >
          {status.kind === 'busy'
            ? strings.options.importBusy
            : analyzed
              ? strings.options.importAgain
              : strings.options.importButton}
        </button>
        <span className="text-[13px] text-slate-600 dark:text-slate-400">
          {strings.options.importDrop}
        </span>
        <input
          ref={inputRef}
          type="file"
          accept=".eml,message/rfc822"
          className="hidden"
          aria-label={strings.options.importButton}
          onChange={(event) => {
            void accept(event.target.files?.[0]);
            // Remis à zéro pour que redéposer le même fichier déclenche un nouvel événement.
            event.target.value = '';
          }}
        />
      </div>

      {/* `role="alert"` : le refus est la seule chose qui se passe à l'écran quand rien ne s'ouvre. */}
      {message !== null && (
        <p role="alert" className="mt-2 text-[13px] text-alert-text">
          {message}
        </p>
      )}
    </section>
  );
}
