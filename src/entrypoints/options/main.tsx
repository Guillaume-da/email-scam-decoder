import ReactDOM from 'react-dom/client';
import { OptionsPage } from '../../ui/options/OptionsPage';
import './style.css';

/**
 * Point de montage de la page d'options.
 *
 * Page autonome : contrairement au content script, rien ici n'est injecté dans Gmail et rien n'est
 * isolé dans un Shadow DOM. L'alias `preact/compat` reste appliqué globalement (ADR 006) — cette
 * page n'utilise que `useState`, `useEffect` et `useId`, tous couverts.
 */
/**
 * Le thème, posé en attribut plutôt que déduit par la feuille de style.
 *
 * Page autonome, hors de Gmail : ici la préférence du système est bien le bon signal. L'attribut
 * sert à partager la même stratégie Tailwind que la bannière injectée, qui, elle, ne peut pas s'y
 * fier — voir adapters/gmail/theme.ts.
 */
function followSystemTheme(): void {
  const query = matchMedia('(prefers-color-scheme: dark)');
  const apply = (): void => {
    document.documentElement.setAttribute('data-theme', query.matches ? 'dark' : 'light');
  };
  apply();
  query.addEventListener('change', apply);
}

followSystemTheme();

const container = document.getElementById('root');
if (container !== null) {
  ReactDOM.createRoot(container).render(<OptionsPage />);
}
