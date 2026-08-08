import react from '@vitejs/plugin-react';
import { defineConfig } from 'wxt';

/**
 * `@wxt-dev/module-react` n'est pas utilisé : il embarque un `@vitejs/plugin-react` qui exige
 * Vite 6, alors que WXT 0.19 fournit Vite 5. Le plugin est donc déclaré directement, dans une
 * version compatible — plutôt que d'imposer une montée de version de l'outillage au milieu d'une
 * phase.
 */
export default defineConfig({
  srcDir: 'src',
  vite: () => ({
    plugins: [react()],
    /**
     * `preact/compat` en lieu et place de React au moment du bundle.
     *
     * Le §3 impose React 18 ; le §Stack de `CLAUDE.md` interdit une dépendance lourde côté
     * injection. Mesuré sur le bundle : React + ReactDOM portent `content.js` de 22 à 191 ko,
     * injectés sur chaque page Gmail. `preact/compat` ramène le total à 68 ko sans toucher une
     * ligne des composants — l'API React 18 utilisée ici (`useState`, `useEffect`, `useId`) est
     * couverte, et l'interface n'utilise ni `Suspense`, ni portails, ni rendu concurrent.
     *
     * Voir docs/adr/006-runtime-de-l-interface.md.
     */
    resolve: {
      alias: {
        react: 'preact/compat',
        'react-dom': 'preact/compat',
        'react-dom/client': 'preact/compat/client',
        'react/jsx-runtime': 'preact/jsx-runtime',
      },
    },
  }),
  manifest: {
    /**
     * Nom et description passent par `_locales/`, seuls textes du projet à le faire.
     *
     * L'ADR 009 avait écarté `chrome.i18n` pour les textes de l'interface — les fiches sont
     * relues par des tests, le glossaire les parcourt, un `messages.json` serait opaque aux deux.
     * Rien de cela ne vaut pour deux chaînes que Chrome lit lui-même dans le manifeste : il n'y a
     * pas d'autre mécanisme, et l'ADR le notait « à reconsidérer avant publication ».
     *
     * Les valeurs restent alignées sur `STRINGS.<langue>.appName` ; `tests/i18n.test.ts` refuse la
     * divergence.
     */
    default_locale: 'fr',
    name: '__MSG_extName__',
    description: '__MSG_extDescription__',
    // Le brut est récupéré par une requête same-origin vers « Afficher l'original ».
    // Voir docs/adr/001-acces-message.md.
    host_permissions: ['https://mail.google.com/*'],
    permissions: ['storage'],
    // La page d'options porte le glossaire (§8) : elle s'ouvre aussi dans un onglet plein, pas
    // seulement dans la fenêtre étroite des réglages de Chrome.
    options_ui: { page: 'options.html', open_in_tab: true },
  },
});
