import { defineConfig } from 'wxt';

// Phase 0 : aucune UI, aucun framework. React et Tailwind arrivent en phase 3.
export default defineConfig({
  srcDir: 'src',
  manifest: {
    name: "Décodeur d'arnaques par e-mail",
    description:
      "Explique les techniques de fraude détectées dans l'e-mail ouvert. Analyse 100 % locale.",
    // Le brut est récupéré par une requête same-origin vers « Afficher l'original ».
    // Voir docs/adr/001-acces-message.md.
    host_permissions: ['https://mail.google.com/*'],
    permissions: ['storage'],
  },
});
