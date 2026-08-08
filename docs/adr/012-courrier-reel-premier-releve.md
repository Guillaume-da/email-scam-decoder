# ADR 012 — Ce que le premier courrier réel a corrigé

Statut : accepté · Date : 2026-08-08 · Complète l'ADR 011

## Contexte

L'ADR 011 refermait la phase 6 sur une réserve explicite : la campagne anti-faux-positifs avait
porté sur du courrier **synthétique réaliste**, et une campagne sur du courrier réel restait à
faire. Elle décrivait la procédure — relever chaque message légitime classé `Suspect` ou `Danger`,
en faire une fixture *avant* de toucher à une règle, corriger la cause et non le symptôme.

Le premier message ainsi relevé est une notification authentique de la Direction générale des
Finances publiques : « Déclaration des revenus : le service de correction en ligne est ouvert ».
SPF, DKIM et DMARC en `pass`, DMARC en `p=REJECT`. L'extension l'a classé **`Danger`, six signaux,
score 82**.

C'est le pire résultat possible : un message d'administration fiscale présenté comme dangereux
apprend exactement l'inverse de ce que l'extension prétend enseigner — que le courrier officiel
ressemble à une fraude, donc qu'aucun repère ne tient.

La fixture est `tests/fixtures/legitimate/dgfip-correction-declaration.eml`, anonymisée sur le seul
destinataire. Elle reproduisait les six signaux et le score à l'unité près.

## Décision

Quatre causes indépendantes, aucune que le corpus synthétique n'aurait produite.

### 1. La distance d'édition ne mesure rien sous quatre caractères

`C1` signalait `x.com` — le compte X officiel de la DGFiP, en pied de page — comme imitant
`c.gle`, le domaine court de Google. La règle compare aussi les labels seuls, TLD exclu, pour
attraper les sosies inter-TLD du genre `paypa1.net`. Ici les labels comparés sont `x` et `c` :
distance 1, seuil 1.

Une modification sur un mot d'une lettre en réécrit la totalité, sur un mot de trois lettres le
tiers. Ce n'est plus une faute de frappe qui trompe l'œil, c'est un autre mot.
`isLookalike` refuse désormais toute comparaison où l'une des deux chaînes fait moins de quatre
caractères.

Ce que cela coûte : `C1` ne détecte plus les sosies par faute de frappe de `edf.fr`, `sfr.fr`,
`caf.fr`, `dhl.com`. C'est le bon côté du compromis — un label de trois lettres a trop de voisins
légitimes pour que la distance d'édition y sépare quoi que ce soit, et chacun de ces domaines était
un générateur de faux positifs. La marque écrite en toutes lettres dans un domaine composé
(`edf-facture-impayee.icu`) reste couverte : elle passe par la recherche du nom comme mot du label.

### 2. Un suffixe public n'est pas toujours ouvert

`C5` signalait `economie.gouv.fr` et `transformation.gouv.fr` comme « sans rapport avec
l'expéditeur » `dgfip.finances.gouv.fr`. Les trois sont des services de l'État français.

La cause est dans la liste publique : `gouv.fr` **est** un suffixe public. Le domaine enregistrable
de `dgfip.finances.gouv.fr` est donc `finances.gouv.fr`, celui d'`economie.gouv.fr` est lui-même,
et la comparaison des domaines enregistrables — celle-là même que l'ADR 011 avait généralisée pour
corriger `A1`, `A4` et `A7` — les sépare correctement. Le défaut n'est pas dans la comparaison, il
est dans ce qu'on en conclut.

`sameBrand` ne pouvait pas rattraper le cas : elle raisonne sur le catalogue de marques, et le
catalogue ne listera jamais les centaines de services publics.

D'où une notion nouvelle, dans `src/core/knowledge/institutions.ts` : le **suffixe à enregistrement
restreint**. Un domaine sous `gouv.fr` n'est délivré qu'à une administration française, sur
dossier ; un attaquant n'en obtient pas. Partager ce suffixe est donc une preuve d'appartenance à
la même institution, ce qu'un suffixe ouvert comme `.fr` ou `.com` ne serait jamais. La liste est
courte — `gouv.fr`, `gov.uk`, `gov`, `mil` — et n'accepte que des suffixes dont la restriction est
vérifiable. Les imitations, `impots-gouv.fr` ou `gouv-fr.com`, ne partagent précisément pas le
suffixe et restent traitées par `C1`, `C3` et `H2`.

### 3. Les réseaux sociaux manquaient au catalogue de marques

`C5` signalait aussi `instagram.com`, et n'a manqué `tiktok.com`, `x.com` et `facebook.com` que
parce qu'elle plafonne à trois signaux. Ces domaines ne sont ni des ESP, ni des hébergeurs
gratuits, ni des marques du catalogue : chaque lien de pied de page comptait comme une destination
étrangère.

X, Facebook, Instagram, TikTok et YouTube entrent au catalogue. Ce sont de vraies cibles
d'hameçonnage — « votre compte Instagram va être supprimé » est un gabarit courant, et `C1`, `C3`
et `B3` en profitent — mais la raison immédiate est le silence de `C5` : presque tout pied de page
institutionnel ou commercial renvoie vers ces profils.

Les alias restent le nom historique. `x` seul, en alias, ferait déclencher `A1` sur tout nom
affiché contenant la lettre — et le nouveau plancher de quatre caractères empêche par ailleurs les
labels `x` et `fb` de redevenir des centres de distance d'édition.

### 4. Dimension inconnue n'est pas dimension nulle

`F6` présentait le logo d'en-tête de la DGFiP, 600 pixels de large, comme un pixel espion. Le test
s'écrivait `(image.width ?? 0) <= 1` : une image sans attribut `width` était traitée comme large de
zéro pixel. Or l'image est déclarée `height="auto"` avec `width:100%` en CSS, c'est-à-dire la façon
normale d'écrire une bannière responsive.

Un vrai pixel espion déclare ses deux dimensions en attributs : il doit occuper 1×1 quel que soit
le client de messagerie, donc il ne peut pas s'en remettre à une feuille de style que la moitié des
clients n'appliquent pas. `F6` exige désormais deux dimensions **connues** et inférieures ou égales
à 1. La détection par le chemin de l'URL — `/open`, `/track`, `/beacon`, `/pixel` — est inchangée.

### 5. Un nom d'hôte interne n'est pas un domaine

`A7` comparait `iusyjiu253.pnma`, domaine du `Message-ID`, à `dgfip.finances.gouv.fr`. `.pnma`
n'est pas un TLD : c'est le nom de la machine émettrice dans le réseau de la DGFiP.

`publicSuffixOf` rend le dernier label pour un TLD inconnu — le bon comportement pour comparer des
domaines, mais il empêche de distinguer un domaine d'Internet d'un nom d'hôte interne. D'où
`hasKnownPublicSuffix`, et le silence de `A7` quand l'identifiant n'est pas émis sous un suffixe de
la liste publique. Ce que la règle y perd — un identifiant forgé sous un TLD trop récent pour la
liste — vaut six points, sous le premier palier.

## Conséquences

Le message sort à `aucun signal détecté`, score 0. Les 1062 tests passent, dont le contrat du
corpus dans les deux sens : les 26 fixtures légitimes ne dépassent pas leur plafond de niveau et ne
déclenchent aucune règle interdite, les fixtures malveillantes déclenchent toujours leur règle
primaire.

Deux enseignements pour la suite de la campagne.

**Le pied de page est un angle mort du corpus synthétique.** Les fixtures écrites à la main portent
sur le corps du message ; le courrier réel porte une signature institutionnelle, des liens de
réseaux sociaux, un logo distant, un identifiant technique. Trois des cinq causes viennent de là.

**Une valeur absente et une valeur nulle ne se confondent pas.** `(x ?? 0) <= 1` et
`registrableDomainOf` sur un nom d'hôte interne sont le même défaut sous deux formes : traiter
« je ne sais pas » comme « je sais que non ». À chercher ailleurs dans le moteur — c'est le genre
de raccourci qui ne se voit que sur du courrier réel.
