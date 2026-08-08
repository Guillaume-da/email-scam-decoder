# ADR 015 — Le préheader, deuxième tentative : ce que `stripTags` laissait passer

Statut : accepté · Date : 2026-08-08 · Suite des ADR 012 à 014

## Contexte

Quatrième message relevé en usage réel : une notification authentique de Google Developer Profile.
SPF, DKIM et DMARC en `pass`, DMARC en `p=REJECT`. Classée **`Suspect`, score 57**, sur deux
signaux — `F1` (texte masqué) et `H3` (caractères invisibles).

Les deux portent sur le même objet : le **bourrage de préheader**. Un courrier de notification
ouvre son corps par une phrase d'aperçu masquée — celle que la messagerie affiche sous l'objet dans
la liste — suivie d'une longue alternance `U+200C`-espace qui empêche la messagerie d'aspirer le
début du message à sa suite. Ici : « Complete your profile » puis 169 antiliants sans chasse.

Ce qui rend ce relevé instructif : **`F1` savait déjà reconnaître un préheader.** La campagne de la
phase 6 lui avait ajouté trois conditions pour cela, après un faux positif sur une notification
Google Maps. Elles n'ont pas joué. Ce n'était donc pas la règle qui était en cause.

## Décision

### 1. `stripTags` gardait le texte de ce qui ne s'affiche jamais

La deuxième condition du garde-fou préheader est « rien de visible avant le bloc masqué » : un
préheader ouvre le message, un bourrage anti-filtre s'intercale après du texte lisible, et c'est ce
qui les sépare.

`stripTags` retirait les balises par un simple `replace(/<[^>]*>/g, '')`. Le contenu textuel des
`<style>`, `<title>` et `<head>` survivait donc au nettoyage. Sur cette notification, cela faisait
**5 144 caractères « visibles » avant le bloc masqué**, tous en CSS :

```
42 Updates from your developer profile span, td, table, div { -webkit-font-smoothing: antialiased; … }
```

La condition tombait, le préheader n'était plus reconnu, la règle parlait.

`stripTags` retire désormais les commentaires HTML et le contenu des `<script>`, `<style>`,
`<title>` et `<head>` avant de retirer les balises. Les balises restantes sont toujours remplacées
par du vide et non par une espace : `<b>pay</b><b>pal</b>.com` doit rester `paypal.com`, sans quoi
`C4` et `H1` cessent de reconnaître un domaine découpé en balises — une technique d'évasion à part
entière.

La correction dépasse `F1` : tout ce qui mesure du volume de texte affiché héritait du biais,
`F4` (message tout en image) au premier chef.

### 2. Un caractère invisible entre deux espaces ne coupe aucun mot

`H3` repose sur une prémisse énoncée dans son propre en-tête : `p[U+200B]asse` n'est plus le mot
`passe` pour un filtre lexical. Le bourrage de préheader place ses `U+200C` **entre des espaces**.
Il ne sépare rien qui ne le fût déjà, il ne contourne aucun filtre — le signaler revient à décrire
une décoration comme une évasion.

Nouvelle exclusion dans `knowledge/invisible.ts`, de même nature que les trois existantes : elle
juge le contexte, pas le caractère. Un caractère invisible n'est retenu que s'il a un caractère de
mot **de chaque côté**. Les exclusions du §H.5 comptent donc maintenant quatre entrées : liant
d'emoji, antiliant grammatical des écritures arabes et indiennes, trait d'union conditionnel, et
caractère qui ne coupe aucun mot.

Ce que cela laisse passer : un bourrage qui ne coupe aucun mot, c'est-à-dire un bourrage qui ne
contourne rien. La détection visée — l'insertion à l'intérieur d'un mot — est inchangée, et sa
fixture malveillante la couvre toujours.

## Conséquences

Le message sort à `aucun signal détecté`. 1094 tests verts, 94 fixtures dont 29 légitimes.

Un enseignement de méthode, distinct de ceux des ADR 012 à 014. Les trois relevés précédents ont
corrigé des règles ; celui-ci corrige une **fonction de parsing partagée**, et le symptôme est
apparu dans une règle qui avait déjà été durcie contre ce cas précis. Un garde-fou qui ne se
déclenche pas ressemble à un garde-fou absent : rien dans le signal affiché n'indiquait que
`isPreheader` avait bien été consultée et avait répondu « non ».

À en tirer pour la suite : quand une règle déjà durcie contre un cas le signale à nouveau,
suspecter d'abord ce qu'elle consomme, pas ce qu'elle décide.
