import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    // Le moteur de règles est constitué de fonctions pures : aucun DOM, aucune API Chrome.
    // Voir CLAUDE.md, principe 6.
    //
    // Les composants sont rendus en chaîne par `react-dom/server`, sans DOM ni navigateur : cela
    // suffit à vérifier ce qui compte ici — qu'aucun texte n'est en dur et que le vocabulaire du
    // §2.2 est respecté. Le rendu réel dans Chrome reste à vérifier à la main.
  },
});
