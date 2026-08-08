# ADR 016 — Le volet latéral remplace la bannière

Statut : accepté · Date : 2026-08-08 · Remplace la décision d'interface du §8, complète l'ADR 006

## Contexte

La maquette « Extension antiphishing modernisée » (Claude Design, projet `799af4cb`) propose deux
directions pour le panneau d'analyse et en retient une explicitement : **le volet latéral**, monté
« en situation » dans la fenêtre du client de messagerie.

Ce que la bannière de la phase 3 faisait mal, et que la maquette nomme : elle s'insère au-dessus du
courrier, en repousse le début hors de l'écran, et grandit à chaque signal déplié. Sur les messages
réels relevés cette semaine — six signaux sur la notification DGFiP avant correction — le message
disparaissait sous son propre diagnostic. Or vérifier un courrier douteux consiste précisément à
lire le message **et** l'analyse en même temps.

## Décision

### Deux surfaces, deux rôles

- **La pastille**, dans l'en-tête du message : une ligne — point de niveau, « Suspect · 4 signaux »,
  « Voir l'analyse ». Elle dit qu'il y a quelque chose à lire, et où. Elle porte aussi les états
  qui n'ouvrent aucun volet : analyse en cours, en-têtes indisponibles, expéditeur exclu — aucun
  d'eux n'a de détail à donner.
- **Le volet**, au bord droit de la fenêtre : en-tête sombre avec le verdict et l'échelle de risque,
  liste des signaux, détail du signal sélectionné, pied avec l'action et la mention de localité.

La liste sépare deux questions que la bannière mélangeait : **combien et lesquels** d'abord,
**pourquoi** ensuite. Un signal à la fois, sélectionné dans la liste — au lieu de six fiches
empilées où l'on perdait le compte.

### Deux racines React, et ce n'est pas un choix d'organisation

Le volet est en `position: fixed`. L'hôte de la pastille porte `contain: layout`, sans quoi les
conteneurs en flex de Gmail l'étirent — bug corrigé en phase 6. Or `contain: layout` fait de
l'élément un bloc conteneur pour ses descendants fixés : dans un hôte unique, le volet se serait
ancré à la pastille au lieu du bord de la fenêtre. D'où deux Shadow DOM, l'un ancré au message,
l'autre à `body`, et l'état d'ouverture partagé hors des deux arbres React.

Le volet n'est monté qu'une fois, au chargement. La pastille, elle, est remontée à chaque message,
puisque Gmail réécrit l'en-tête du courrier et l'emporte avec lui.

### Fixé à la fenêtre, pas inséré dans la grille de Gmail

La maquette montre le volet comme une colonne de la mise en page, qui comprime le message. Le
reproduire supposerait de modifier la mise en page de Gmail depuis un content script — ce que le
projet a déjà tenté et cassé une fois (« sortir la bannière de la mise en page de Gmail », phase 6).

**Ce que ce choix coûte, dit franchement :** le volet recouvre la partie droite de l'interface au
lieu de la comprimer. Sur une fenêtre étroite, il masque une partie du message. Il se referme d'un
clic sur la croix, d'un clic sur la pastille, ou par Échap, et sa largeur est plafonnée à 92 % de la
fenêtre pour qu'il reste toujours un bord de message visible.

### Ouverture automatique à partir de `suspect`

En dessous, le volet attend d'être demandé. Un panneau qui s'ouvre sur chaque message finit par
être refermé sans être lu — et emporte avec lui ceux qui méritaient un regard. À `suspect`, le §7
considère que plusieurs techniques connues sont réunies : cela vaut d'interrompre la lecture.

### Trois écarts assumés par rapport à la maquette

1. **Pas de bouton « Supprimer »**, ni de lien « neutralisé » dans le corps du message. Le
   principe 3 est explicite : aucune action destructive, l'extension informe. Une extension qui
   supprime n'a aucun moyen de savoir si elle a raison, et un faux positif effacerait un message
   légitime — la semaine écoulée en a produit onze. Reste « Ce message est légitime », réversible
   depuis la page d'options.
2. **Pas d'IBM Plex.** La maquette la charge depuis `fonts.googleapis.com` ; le principe 1 interdit
   tout appel réseau au runtime. Piles système, sans-serif et monospace.
3. **L'échelle de risque compte trois barreaux, pas six.** Six crans supposeraient six niveaux ; le
   moteur en a quatre, dont le premier est l'absence de signal. `aucun` n'allume aucun barreau :
   en allumer un laisserait entendre un risque résiduel que rien ne mesure. L'échelle montre le
   palier, pas le score — le score n'a pas de maximum et le mettre en jauge revendiquerait une
   précision que le §7 ne prétend pas avoir. Il reste lisible dans les détails techniques.

## Conséquences

`FindingCard` disparaît, remplacé par `SignalDetail` — même contrat, quatre blocs dans le même
ordre, valeurs réelles avant explications. La palette `slate` de Tailwind cède la place aux gris
chauds de la maquette, avec un pendant sombre pour Gmail en thème sombre : l'en-tête du volet est
le seul bloc qui ne suit pas le thème, parce que le verdict doit se lire au même endroit et de la
même façon quel que soit le réglage.

Trois points d'accessibilité, qui ne sont pas des ajouts mais des conditions :

- la liste est un jeu d'onglets ARIA — c'est ce que le motif est —, navigable aux flèches ;
- l'étiquette de sévérité est **écrite**, pas seulement colorée : un point orange ne dit rien à un
  lecteur d'écran, ni à un daltonisme rouge-vert ;
- l'échelle de risque porte un libellé lu, le rapport chiffré étant décoratif.

1104 tests verts. Les tests de rendu couvrent désormais le volet : les quatre blocs, l'ordre
preuves-puis-explications, le vocabulaire du §2.2 sur un message sans signal, l'absence de toute
action destructive, et le cloisonnement des langues.

Ce qui reste ouvert : la maquette montre un panneau replié en pastille dans l'en-tête, ce qui est
implémenté, mais rien n'indique où la pastille doit vivre quand Gmail affiche une conversation à
plusieurs messages. Aujourd'hui elle s'ancre au message ouvert, comme la bannière avant elle.
