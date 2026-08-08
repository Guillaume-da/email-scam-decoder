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
  theme: {
    extend: {
      /**
       * Palette du volet d'analyse, reprise de la maquette « Extension antiphishing modernisée ».
       *
       * Elle remplace le nuancier `slate` de Tailwind, qui donnait une bannière d'alerte système ;
       * la maquette vise l'inverse — un document qu'on lit. D'où les gris chauds (`sand`, `quill`)
       * et l'encre presque noire de l'en-tête (`ink`).
       *
       * Les tons d'alerte sont volontairement désaturés par rapport au rouge Tailwind : le §2.6
       * demande de décrire une technique, pas d'effrayer. `alert` reste distinct de `warn` à l'œil
       * comme au contraste, y compris pour un daltonisme rouge-vert, parce que le libellé — ÉLEVÉ,
       * MOYEN, INFO — porte la même information que la couleur.
       */
      colors: {
        ink: { DEFAULT: '#1c1b19', soft: '#343128', line: '#3d3a34', mute: '#8f887e' },
        sand: {
          50: '#faf9f7',
          100: '#f4f2ee',
          200: '#efece6',
          300: '#e3dfd8',
          400: '#d6d0c6',
          500: '#c9c3b9',
        },
        quill: {
          100: '#c4beb4',
          300: '#a9a196',
          500: '#8a8378',
          700: '#6f6a63',
          800: '#4a463f',
          900: '#3a3630',
        },
        /** Gmail en thème sombre : mêmes rôles, mêmes contrastes, autre fond. */
        night: { 50: '#262521', 100: '#201f1d', 200: '#2e2c27', 300: '#37342e', 400: '#454138' },
        alert: { dot: '#c2410c', text: '#9a2f0c', bg: '#fdf0e7', line: '#f6ddca' },
        warn: { dot: '#e08a4e', text: '#8a5a20', bg: '#fdf6ec', line: '#f2e3cd' },
        advice: { bg: '#f2f6fb', line: '#dde7f4', label: '#2f5bb7', text: '#22304a' },
        /** Le mot du niveau, sur l'encre de l'en-tête. */
        level: { none: '#c4beb4', caution: '#ecc07a', suspect: '#f4a86a', danger: '#f28368' },
      },
      /**
       * La maquette demande IBM Plex, chargé depuis `fonts.googleapis.com`. Le principe 1 interdit
       * tout appel réseau au runtime : ce sont donc des piles système, qui rendent le même dessin
       * — humaniste en texte, à chasse fixe pour les valeurs techniques.
       */
      fontFamily: {
        sans: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Helvetica', 'Arial', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'Liberation Mono', 'monospace'],
      },
    },
  },
  plugins: [],
};
