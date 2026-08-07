import { useId } from 'react';
import type { Locale, LocalePreference } from '../../core/knowledge/locale';
import { LOCALES } from '../../core/knowledge/locale';
import { stringsFor } from '../strings';

/** Le nom de chaque langue, écrit dans cette langue : personne ne cherche « French » en français. */
const LANGUAGE_NAMES: Readonly<Record<Locale, string>> = {
  fr: 'Français',
  en: 'English',
};

export function LanguageChooser({
  value,
  effective,
  onChange,
}: {
  value: LocalePreference;
  /** La langue réellement appliquée, qui n'est pas `value` quand la préférence est « auto ». */
  effective: Locale;
  onChange: (preference: LocalePreference) => void;
}) {
  const strings = stringsFor(effective);
  const groupId = useId();

  return (
    <section aria-labelledby={groupId} className="mt-8">
      <h2 id={groupId} className="text-[17px] font-semibold">
        {strings.options.languageSection}
      </h2>

      <div className="mt-3 flex flex-wrap gap-2">
        <Choice
          checked={value === 'auto'}
          label={strings.options.languageAuto}
          onSelect={() => onChange('auto')}
        />
        {LOCALES.map((locale) => (
          <Choice
            key={locale}
            checked={value === locale}
            label={LANGUAGE_NAMES[locale]}
            onSelect={() => onChange(locale)}
          />
        ))}
      </div>

      <p className="mt-2 text-[13px] text-slate-600 dark:text-slate-400">
        {strings.options.languageHint}
      </p>
    </section>
  );
}

/**
 * Un vrai bouton radio, masqué mais présent.
 *
 * Un `div` cliquable serait plus court à écrire et invisible au clavier comme au lecteur d'écran.
 * Le §8 impose l'accessibilité clavier : l'élément natif la fournit sans qu'on ait à la réécrire.
 */
function Choice({
  checked,
  label,
  onSelect,
}: {
  checked: boolean;
  label: string;
  onSelect: () => void;
}) {
  return (
    <label
      className={`cursor-pointer rounded border px-3 py-1.5 text-[13.5px] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 ${
        checked
          ? 'border-slate-800 bg-slate-800 text-white dark:border-slate-200 dark:bg-slate-200 dark:text-slate-900'
          : 'border-slate-300 hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800'
      }`}
    >
      <input
        type="radio"
        name="locale"
        className="sr-only"
        checked={checked}
        onChange={onSelect}
      />
      {label}
    </label>
  );
}
