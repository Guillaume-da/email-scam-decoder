/** @type {import('tailwindcss').Config} */
export default {
  /**
   * Le mode sombre suit un attribut, pas la préférence du système (§8).
   *
   * `media` paraissait le choix évident : la préférence système est ce que l'utilisateur a
   * réellement choisi. Sauf que Gmail a son propre réglage de thème, indépendant du système. Un
   * système en clair avec un Gmail en sombre donnait une bannière claire dans une page sombre,
   * dont le texte héritait de la couleur environnante — illisible.
   *
   * L'attribut est posé par le code qui, lui, sait de quel thème il s'agit : la couleur mesurée de
   * Gmail pour la bannière injectée, la préférence système pour la page d'options, qui est une
   * page autonome.
   */
  darkMode: ['selector', '[data-theme="dark"]'],
  content: ['./src/**/*.{ts,tsx,html}'],
  theme: { extend: {} },
  plugins: [],
};
