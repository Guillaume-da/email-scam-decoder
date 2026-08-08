# Note au relecteur

À coller dans le champ de remarques du formulaire de soumission. C'est la pièce la plus utile du
dossier : deux éléments du paquet ressemblent, de loin, à des signaux d'alerte connus. Mieux vaut
les expliquer d'avance que se voir refuser puis argumenter.

---

## Le résumé en cinq lignes

```
Extension 100 % locale qui explique les techniques de fraude présentes dans l'e-mail Gmail ouvert.
Aucun serveur, aucun compte, aucune mesure d'audience, aucun code distant, aucun eval.
Permissions : storage, et le seul site mail.google.com.
Deux points du paquet méritent une explication : un content script en monde page, et une requête
same-origin vers Gmail. Les voici.
```

---

## 1. Le content script en monde page (`world: "MAIN"`)

`src/entrypoints/main-world.content/index.ts` — 52 lignes, livré minifié dans
`content-scripts/main-world.js`.

```
Ce script est le seul du paquet à s'exécuter dans le monde de la page, et il ne fait qu'une chose :
lire le jeton de session `ik` que Gmail place dans `window.GLOBALS`. Cette variable n'existe pas
dans le monde isolé, d'où ce détour.

Il ne lit rien d'autre. Il ne touche à aucun contenu de message. Il ne répond qu'aux messages
`postMessage` venant de la même fenêtre et de la même origine, et sa réponse ne contient que ce
jeton. Il n'injecte aucun code, ne crée aucune balise script, et ne charge rien.

Le fichier source fait 52 lignes et se lit d'un bloc ; son en-tête de commentaire dit exactement
cela. Dans le paquet il est minifié, donc illisible tel quel — c'est la source qu'il faut ouvrir.
```

Pourquoi c'est demandé : le monde page est le vecteur classique du code distant. Ici il n'y a pas de
code distant du tout — le point suivant l'établit.

## 2. La requête vers `view=om`

`src/adapters/gmail/view-om-source.ts`, ligne 79. C'est le seul `fetch` du projet vers une origine
distante.

```
L'extension a besoin des en-têtes bruts du message : SPF, DKIM, DMARC, Received, ARC. Le DOM de
Gmail ne les expose pas, et il donne du reste une version déjà transformée — liens réécrits par un
redirecteur, images proxifiées, texte normalisé. Une analyse fondée là-dessus décrirait la
transformation, pas le message.

Elle fait donc une requête same-origin vers l'URL « Afficher l'original » de Gmail, avec les cookies
de la session en cours : exactement la requête que le navigateur effectue quand l'utilisateur clique
sur cette entrée de menu. Rien n'est envoyé à un tiers ; le seul paramètre est l'identifiant du
message ouvert.

Garde-fous, parce que l'analyse est automatique à l'ouverture de chaque message :
- un cache de 50 messages, pour ne pas redemander le même brut à chaque réouverture ;
- un intervalle minimal de 400 ms entre deux requêtes ;
- un échec toujours explicite — « en-têtes indisponibles, message non analysé » — jamais dégradé
  en une analyse partielle qui ressemblerait à un feu vert.

L'API Gmail avec OAuth aurait été l'autre voie. Elle a été écartée : le scope nécessaire est
restreint, et son coût de conformité est hors de portée d'un outil gratuit et sans revenu. Le
raisonnement complet est public, dans docs/adr/001-acces-message.md.
```

## 3. Vérifications que le relecteur peut faire vite

```
- Aucun eval, aucun new Function, aucun script distant, aucune balise script créée dynamiquement.
  Le seul innerHTML écrit par notre code est une LECTURE, pour chercher le jeton `ik` dans le source
  de la page ; les écritures présentes dans le paquet viennent du moteur de rendu (Preact).
- Le paquet contient trois appels `fetch`. Un seul sort de l'extension, celui décrit ci-dessus ;
  les deux autres appartiennent au cadre WXT et chargent la feuille de style de l'extension depuis
  `chrome-extension://<id>/`. Nous le précisons parce qu'un `grep fetch(` en trouve trois.
- Aucune bibliothèque de télémétrie. Les dépendances embarquées sont postal-mime (analyse MIME),
  preact (interface) et zod (validation) — aucune n'émet de requête.
- Aucune donnée n'est envoyée nulle part : le seul fetch sortant est celui décrit ci-dessus.
- Le contenu du message circule uniquement entre le content script et le service worker, par
  runtime.sendMessage, à l'intérieur de l'extension.
- Le code source complet est public, et la politique de confidentialité désigne nommément les
  fichiers à lire pour la vérifier.
- Sans compte Gmail, l'extension se teste entièrement depuis sa page d'options : elle accepte un
  fichier .eml déposé, et l'analyse avec exactement les mêmes règles. Des messages d'exemple
  complets se trouvent dans tests/fixtures/ du dépôt public.
```

**Ce dernier point vaut d'être lu comme une facilité offerte au relecteur** : la fonction principale
est démontrable sans ouvrir de boîte Gmail ni créer de compte. Elle n'ajoute aucune permission — un
`<input type="file">`, le fichier remis par l'utilisateur — et le fichier déposé n'est pas conservé,
contrairement au cache décrit ci-dessous.

## 4. Sur le stockage local de courrier

Point à ne pas laisser découvrir par le relecteur : le cache retient le contenu **intégral** de
50 messages.

```
Le cache des bruts conserve le contenu complet des 50 derniers messages analysés, en-têtes, corps et
pièces jointes comprises, dans storage.local. C'est la donnée la plus sensible que l'extension
manipule, et elle ne quitte jamais la machine.

Elle existe pour une raison de sobriété : sans elle, rouvrir un message redemanderait son brut à
Gmail à chaque fois. Le plus ancien est effacé au-delà de 50. La désinstallation efface l'ensemble.

La politique de confidentialité le dit explicitement plutôt que de le résumer en « un cache ».
```
