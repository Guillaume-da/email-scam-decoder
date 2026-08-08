# ADR 014 — `C4` face à un routeur opaque : ce que la règle accepte de perdre

Statut : accepté · Date : 2026-08-08 · Suite des ADR 012 et 013

## Contexte

Troisième message relevé en usage réel : une lettre d'information authentique de Malakoff Humanis.
SPF, DKIM et DMARC en `pass`. Classée **`Suspect`, score 45**, sur un seul signal — mais le plus
lourd de la catégorie.

```
Ce que le lien affiche : www.orias.fr
Où il mène réellement  : http://t.communication.malakoffhumanis.com/r/?id=c8v8ya532,50jzm617,13776n14
```

C'est la mention légale obligatoire d'un intermédiaire en assurance : le renvoi vers le registre
de l'ORIAS. Le lien passe par le compteur de clics de l'expéditeur, et **la destination est
derrière un identifiant opaque** — pas une URL encodée que `effectiveTargetOf` saurait lire.

`C4` comparait le texte d'ancre à l'hôte **visible** du `href`. Elle affirmait donc « le lien mène
ailleurs » alors qu'elle ignore où il mène. C'est le défaut déjà nommé à l'ADR 012 : traiter « je
ne sais pas » comme « je sais que non ».

Les quatre autres signaux affichés par l'extension sur ce message — `C1` sur `x.com`, `C5` sur
Facebook, X et TikTok — étaient déjà corrigés sur `main` ; le build chargé dans le navigateur était
simplement antérieur.

## Décision

Deux changements dans `C4`, qui vont en sens inverse et se compensent.

### La comparaison porte sur la destination effective

`C4` comparait l'ancre à `link.hrefDomain`, l'hôte visible. Elle compare désormais la destination
effective — l'URL encodée s'il y en a une, le lien lui-même sinon, c'est-à-dire exactement ce que
`C5` fait depuis la phase 2.

Ce changement **ajoute** un cas : un routeur qui affiche `www.banque-meridien.fr/espace-client` en
ancre et encode `espace-meridien-verif.icu` dans son paramètre `url` est maintenant signalé, avec
la destination décodée en preuve au lieu du domaine du routeur. Il en **retire** un autre, faux :
un bouton de newsletter dont l'ancre annonce le site de l'expéditeur et dont le `href` passe par
un ESP qui encode ce même site n'annonce rien de faux.

Fixture : `malicious/c-links/c4-tracked-anchor-mismatch.eml`.

### La règle se tait devant un routeur opaque

Quand la destination effective reste le routeur lui-même — aucune URL encodée à lire — et que ce
routeur relève du domaine enregistrable de l'expéditeur ou d'un ESP connu, `C4` se tait. Dans les
deux cas, ce que l'on voit est un intermédiaire choisi par l'expéditeur, pas une destination.

Fixture : `legitimate/assureur-mention-legale-orias.eml`.

**Ce que cela coûte, et il faut le dire sans l'enrober.** Un attaquant qui héberge son propre
redirecteur sur son propre domaine authentifié, sous une ancre affichant `www.banque.fr`, passe
désormais sous `C4` — 45 points, le poids le plus lourd de la catégorie `c-links`. Il reste traité
par `C1`, `C3` et `A1`, qui portent sur l'imitation de marque elle-même, et par `C5` si le lien
sort de son périmètre ; mais le signal spécifique « l'adresse affichée n'est pas la destination »
disparaît pour ce cas.

L'alternative examinée était de conserver un signal de poids faible disant « l'adresse affichée
n'est pas celle que vous ouvrirez d'abord, et la destination est inconnue ». Écartée pour
maintenant : elle se déclencherait sur toute mention légale d'assureur, de banque et de mutuelle
françaises — c'est-à-dire sur une classe entière de courrier légitime — pour un signal que
l'utilisateur ne peut pas exploiter. Le principe 5 tranche : un faux positif coûte plus cher qu'un
faux négatif. À rouvrir si un cas réel montre que la perte se paie.

## Conséquences

Le message sort à `aucun signal détecté`. 1083 tests verts, 93 fixtures dont 28 légitimes.

Le motif des trois relevés se confirme et se précise. L'ADR 012 pointait le pied de page, l'ADR 013
la chaîne d'expédition ; celui-ci pointe **la mention légale**, qui est le troisième bloc que le
corpus synthétique n'écrit jamais et que le courrier réel porte toujours. Les trois partagent une
propriété : ce sont des zones où l'expéditeur cite des tiers — un réseau social, un facturier, un
registre officiel — et où le moteur lisait « tiers » comme « étranger ».
