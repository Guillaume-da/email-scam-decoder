import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Le moteur de règles est constitué de fonctions pures : aucun DOM, aucune API Chrome.
    // Voir CLAUDE.md, principe 6.
  },
});
