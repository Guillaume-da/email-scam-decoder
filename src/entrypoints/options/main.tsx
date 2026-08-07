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
const container = document.getElementById('root');
if (container !== null) {
  ReactDOM.createRoot(container).render(<OptionsPage />);
}
