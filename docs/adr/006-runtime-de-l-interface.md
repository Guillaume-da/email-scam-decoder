# ADR 006 — Runtime de l'interface injectée

**Statut :** accepté · **Date :** 2026-08-06 · **Phase :** 3

## Contexte

Deux exigences du projet se contredisent directement.

Le §3 de `docs/PROJET.md` impose **React 18 + Tailwind pour toutes les UI**. Le §Stack de
`CLAUDE.md` impose que **le content script reste léger : pas de dépendance lourde côté injection**.

Ce n'est pas une contradiction théorique. Mesuré sur le bundle réel :

| Configuration | `content.js` |
|---|---|
| Avant la phase 3 (aucune UI) | 22,7 ko |
| React 18 + ReactDOM | **191,1 ko** |
| `preact/compat` (alias, composants inchangés) | **68,4 ko** |

168 ko injectés dans chaque page Gmail, à chaque chargement, pour une bannière et un panneau.

## Décision

**`preact/compat` par alias de bundle.** Les composants restent écrits en React et importent
`react` : la substitution a lieu au moment du bundle, dans `wxt.config.ts`.

```ts
resolve: {
  alias: {
    react: 'preact/compat',
    'react-dom': 'preact/compat',
    'react-dom/client': 'preact/compat/client',
    'react/jsx-runtime': 'preact/jsx-runtime',
  },
}
```

## Conséquences

**Ce qui ne change pas.** Aucun composant n'est modifié. Les types restent ceux de `@types/react`,
`tsc` continue de valider contre l'API React 18, et revenir en arrière consiste à supprimer quatre
lignes.

**Ce qui est perdu.** L'API couverte par `preact/compat` n'est pas exhaustive. Cette interface
n'utilise que `useState`, `useEffect` et `useId`, tous supportés. En revanche `Suspense`, les
portails, le rendu concurrent et `useSyncExternalStore` sont soit absents, soit approximés — ce qui
contraint les phases suivantes.

**Contrainte pour la suite.** Les pages d'options et le glossaire (phase 5) ne sont **pas** des
content scripts : rien ne les oblige à partager cet alias. Si l'une d'elles a besoin de React
complet, l'alias peut être restreint aux points d'entrée injectés plutôt qu'appliqué globalement.

## Alternative écartée

**Bannière en JavaScript nu, panneau React chargé au clic** via `web_accessible_resources`. Elle
donnait le meilleur résultat brut — ~25 ko pour qui n'ouvre pas le détail — mais imposait deux
chemins de rendu à maintenir pour la même information, et un chargement asynchrone au moment
précis où l'utilisateur attend une réponse. Le gain ne justifiait pas cette complexité à ce stade.
