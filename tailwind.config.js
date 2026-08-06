/** @type {import('tailwindcss').Config} */
export default {
  // Le mode sombre suit la préférence du système (§8). Gmail ne l'expose pas de façon fiable
  // depuis un Shadow DOM, et la préférence système est ce que l'utilisateur a réellement choisi.
  darkMode: 'media',
  content: ['./src/**/*.{ts,tsx,html}'],
  theme: { extend: {} },
  plugins: [],
};
