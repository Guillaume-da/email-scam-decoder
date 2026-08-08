# ADR 019 — Import manuel d'un fichier `.eml`

**Statut :** accepté · **Date :** 2026-08-08 · **Phase :** après ADR 018 · **Complète l'ADR 001**

## Contexte

L'ADR 018 vient de fermer l'analyse automatique chez Outlook Web : son plan de données exige un
jeton OAuth que seule sa page détient, et le reprendre serait usurper le client first-party de
Microsoft. La conclusion vaut au-delà d'Outlook — tout webmail qui authentifie ses appels autrement
que par les cookies est hors de portée du même mécanisme.

Il reste pourtant une matière parfaitement exploitable : le fichier `.eml`. Le spike de l'ADR 018
l'a mesuré sur du vrai courrier — le fichier téléchargé depuis Outlook est le message **livré**,
chaîne `Received` complète, `Authentication-Results`, les deux `DKIM-Signature` intactes, MIME entier,
en CRLF. C'est exactement ce que `view=om` rend chez Gmail. Les catégories A et B, qui font l'essentiel
de la valeur du produit, s'y appliquent sans rien changer.

Et le moteur sait déjà le lire : `src/core/message-source/eml-source.ts` existe depuis la phase 0,
il fait tourner les 94 fixtures du corpus. Ce qui manque n'est pas le moteur, c'est une porte.

## Décision

**Un dépôt de fichier `.eml` dans la page d'options.** L'utilisateur télécharge le message depuis son
webmail — « Télécharger » chez Outlook, « Télécharger le message » chez Gmail — et le dépose ici.

### 1. Dans la page d'options, pas ailleurs

Aucun nouveau point d'entrée, aucune nouvelle permission, aucun hôte supplémentaire au manifeste. La
page d'options existe, s'ouvre dans un onglet plein, et c'est déjà là que vivent les réglages, les
exclusions et le glossaire. Une fenêtre surgissante ou un point d'entrée dédié coûterait une surface
de plus à maintenir pour la même fonction.

### 2. Le fichier ne sort pas du navigateur, et n'y reste pas

Il est lu en octets côté page, transmis au service worker par le même message `analyze` que le
courrier Gmail, analysé, puis oublié. **Il n'est pas mis en cache** : le cache des bruts
(`src/adapters/cache/raw-cache.ts`) existe pour éviter de refaire une requête réseau, or il n'y en a
aucune ici. Écrire sur le disque de quelqu'un un fichier qu'il vient de nous montrer serait un coût
sans contrepartie.

### 3. Un fichier importé n'alimente pas le carnet de contacts

C'est la décision la moins visible et la plus importante. Le service worker apprend de chaque
message analysé (`learnFrom`, ADR 007), et ce carnet est ce qui permet à `G1` de dire « premier
contact avec cet expéditeur ».

Or l'usage évident de cet import est de **soumettre un message suspect**. Quelqu'un qui teste un
courrier d'hameçonnage enseignerait ainsi à l'extension que l'attaquant est un correspondant connu —
et `G1` se tairait sur l'attaque suivante, celle qui arrive vraiment dans la boîte. Le geste destiné
à se protéger produirait l'angle mort.

Le protocole gagne donc un champ `origin` (`'webmail' | 'import'`). Le carnet est **lu** dans les
deux cas — le contexte reste juste — mais n'est **écrit** que pour le courrier venu du webmail.

### 4. Le fichier est examiné avant d'être envoyé

Trois refus explicites, énoncés dans l'interface plutôt que déguisés en erreur d'analyse :

- **vide** ;
- **plus de 10 Mo** — le brut voyage en chaîne binaire dans `runtime.sendMessage`, qui sérialise en
  JSON ; au-delà, la page se fige avant que le moteur ne voie quoi que ce soit. Le plafond est celui
  du transport, pas celui de l'analyse, laquelle a déjà ses propres bornes
  (`MAX_ANALYZED_CHARS`, `src/core/limits.ts`) ;
- **ne ressemble pas à un message** : la première ligne n'est ni un champ d'en-tête RFC 5322 ni un
  séparateur `From ` d'archive mbox. `looksLikeRfc822` (`src/core/message-source/rfc822.ts`), extrait
  du déballage `view=om` lors du refactoring des adaptateurs, sert ici sans modification.

Sans ce contrôle, déposer un PDF rendrait « le message n'a pas pu être lu », ce qui se lit comme une
panne de l'extension et non comme une erreur de fichier.

### 5. Le résultat s'affiche dans le volet existant

`AnalysisPanel` est réutilisé tel quel, avec ses signaux, ses fiches, ses détails techniques et sa
formulation du §2.2. Un second affichage de verdict finirait par diverger du premier — deux
vocabulaires pour la même chose, dont un seul serait relu.

## Ce que cette décision n'est pas

**Ce n'est pas la prise en charge d'Outlook.** Rien n'est analysé automatiquement, aucun message
n'est lu dans une boîte, et l'interface ne doit pas laisser croire le contraire. C'est un outil
d'examen ponctuel, sur un fichier que l'utilisateur a lui-même exporté.

La distinction n'est pas rhétorique : quelqu'un qui croirait sa boîte Outlook surveillée serait moins
prudent qu'avant d'installer l'extension. Le §2.2 interdit d'affirmer qu'un message est sûr ; la même
exigence vaut pour la couverture — on ne laisse pas supposer une protection qui n'existe pas.

## Conséquences

- `AnalyzeRequest` gagne `origin`. Le content script envoie `'webmail'` explicitement plutôt que de
  compter sur une valeur par défaut : un protocole où l'omission décide d'un effet de bord sur des
  données persistantes est un protocole qui se trompera un jour.
- La ligne de confidentialité de la page d'options reste vraie : l'import n'émet aucune requête.
- Les textes FR/EN doivent dire d'où vient le fichier attendu, sans nommer un webmail que
  l'extension ne prend pas en charge.

## Point ouvert

Le glisser-déposer depuis la fenêtre du webmail directement — sans passer par le disque — n'est pas
traité. Il supposerait un content script sur les hôtes concernés, donc une permission d'hôte demandée
pour une fonction de confort. Le rapport ne le justifie pas aujourd'hui.
