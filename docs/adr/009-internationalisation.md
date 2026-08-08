# ADR 009 — Internationalisation FR/EN sans `chrome.i18n`

**Statut :** accepté · **Date :** 2026-08-07 · **Phase :** 5

## Contexte

Le §8 impose l'internationalisation FR/EN « dès le départ », et précise où vivent les textes : « les
textes pédagogiques sont dans `core/knowledge`, jamais en dur dans les composants ».

Le mécanisme standard d'une extension est `chrome.i18n` : des fichiers `_locales/<langue>/messages.json`,
une fonction `getMessage(cle)`, et la langue choisie par le navigateur.

## Décision

**Les textes restent des données TypeScript, dans `core/knowledge` et `ui/strings`.** `chrome.i18n`
n'est pas utilisé.

Trois raisons, dans l'ordre de leur poids.

**1. Le catalogue pédagogique n'est pas de l'habillage, c'est le produit.** Les 56 fiches sont la
raison d'être de l'extension (§1). Elles sont relues par des tests — quatre blocs non vides, aucune
formulation rassurante, aucun jugement sur la personne, parité stricte entre les langues. Un
`messages.json` est opaque au compilateur et aux tests : la parité FR/EN redeviendrait une
vérification humaine, faite une fois puis oubliée.

**2. Le glossaire lit les mêmes textes hors contexte.** Le §8 veut un glossaire consultable dans la
page d'options. Il parcourt le catalogue, filtre, cherche dans le corps des fiches. Cela demande des
données, pas une fonction de traduction clé par clé.

**3. La langue est un réglage, pas un état du navigateur.** `chrome.i18n` fige la langue sur celle du
navigateur, sans possibilité de la changer depuis l'extension. Le §8 demandant FR **et** EN, un
lecteur bilingue doit pouvoir choisir — d'où la préférence `auto | fr | en` et la résolution par
`resolveLocale`, fonction pure et testée.

## Conséquences

- `Locale = 'fr' | 'en'` et `resolveLocale(preference, languesDéclarées)` vivent dans
  `core/knowledge/locale.ts`. Aucune API navigateur : `declaredLanguages()` isole le seul accès à
  `navigator`.
- Les libellés courts du catalogue deviennent bilingues (`label: { fr, en }`), ce qui permet au
  glossaire d'afficher aussi les règles sans fiche — `C10`, `C14`, `E10`.
- `tests/i18n.test.ts` vérifie que les deux dictionnaires d'interface déclarent exactement les mêmes
  clés, et `tests/explanations.test.ts` que les deux catalogues couvrent les mêmes règles **sans
  qu'aucun texte anglais ne soit resté en français**. Une traduction oubliée est complète et bien
  formée : seule la comparaison des chaînes la révèle.
- Le nom et la description dans le manifeste restent en français. Les traduire exigerait
  `_locales/`, donc `chrome.i18n`, pour deux chaînes visibles uniquement dans le gestionnaire
  d'extensions. À reconsidérer avant publication, pas avant.

## Reconsidéré à la publication — 2026-08-08

Le moment est venu, et la conclusion s'inverse pour ces deux chaînes-là seulement.

Ce que l'ADR reproche à `messages.json` — être opaque au compilateur et aux tests — ne vaut que
contre un mécanisme *concurrent* de celui des fiches. Or le nom et la description du manifeste ne
sont pas lus par le projet : ils sont lus par Chrome, avant tout code. `_locales/` n'y est pas une
alternative discutable, c'est le seul mécanisme existant. Et la fiche du Chrome Web Store en fait
la première phrase que voit un utilisateur anglophone.

- `src/public/_locales/{fr,en}/messages.json` déclarent `extName` et `extDescription`.
  `wxt.config.ts` porte `default_locale: 'fr'` et les renvois `__MSG_*`.
- La divergence des deux sources est le seul risque réel, et il est testé :
  `tests/i18n.test.ts` (« manifeste bilingue ») exige `extName === STRINGS[langue].appName`,
  la description non vide et sous 132 caractères, et lui applique le §2.2 — une description qui
  promettrait « sûr », « sécurisé », *safe* ou *secure* fait échouer la suite.
- **Rien d'autre ne bascule.** Aucun composant, aucune fiche pédagogique, aucun lexique n'appelle
  `chrome.i18n` ; le réglage `auto | fr | en` et `resolveLocale` restent la seule autorité sur la
  langue de l'interface. La décision principale de cet ADR tient.

## Alternative écartée

**`chrome.i18n` pour l'interface, données TypeScript pour les fiches.** Deux mécanismes pour un même
besoin, une seule ligne de code capable de les confondre, et le réglage de langue impossible à tenir
sur la moitié des textes.
