# ADR 011 — Durcissement : budget de temps, bornes d'analyse, campagne anti-faux-positifs

**Statut :** accepté · **Date :** 2026-08-07 · **Phase :** 6

## Contexte

Le §9 fixe trois exigences pour la phase 6 : analyse sous 150 ms, résilience aux changements du DOM
de Gmail, et campagne anti-faux-positifs. Les trois se ressemblent sur un point : elles ne se
décrètent pas, elles se mesurent.

## 1. Performance — ce que la mesure a montré

Sur le corpus, l'analyse tenait en 14 ms au pire. Le corpus fait 5 ko par message : il ne prouvait
rien. Mesuré sur des messages synthétiques de taille réaliste, puis excessive :

| Cas | Avant | Après |
|---|---|---|
| Newsletter de 200 liens (29 ko) | 264 ms | 46 ms |
| Newsletter de 2 000 liens (292 ko) | 2 442 ms | 71 ms |
| Corps texte de 100 ko | 1 910 ms | 63 ms |
| Corps texte de 1 Mo | 23 511 ms | 56 ms |
| Corps de 500 ko en écritures mêlées | 13 156 ms | 65 ms |

Une newsletter ordinaire dépassait donc le budget d'un facteur deux, et un message d'un mégaoctet
bloquait le service worker pendant vingt-trois secondes.

### Trois causes, toutes algorithmiques

**`H2` recalculait les squelettes en boucle.** La règle compare chaque mot du message à chaque cible
connue, et chaque comparaison recalculait le squelette des deux chaînes. Sur un corps de 100 ko :
quinze mille mots × une centaine de cibles. Les cibles sont désormais **indexées par squelette** —
la comparaison devient une lecture de table de hachage — et `skeleton` est mémoïsée. 1 810 ms → 4 ms,
sans qu'aucun verdict ne change.

**Les neuf règles lexicales normalisaient le même texte chacune de leur côté.** Neuf parcours
caractère par caractère et neuf décompositions NFD pour un résultat identique. La normalisation est
maintenant faite une fois par message, dans une `WeakMap` indexée sur le message : le cache
disparaît avec lui et les règles restent pures.

**`H1` testait dix-neuf expressions Unicode par caractère.** Mémoïsation par caractère — le domaine
des clés est borné par nature — et sortie anticipée sur les mots entièrement ASCII, qui ne peuvent
mélanger aucune écriture. 81 ms → 3 ms.

### Ce que l'optimisation ne pouvait pas résoudre

Le coût résiduel est proportionnel au volume : il existe toujours un message assez gros pour faire
tomber n'importe quel budget. D'où des **bornes explicites** : 64 ko de texte, 300 liens.

**Une borne atteinte est toujours dite.** `RiskAssessment.limits` remonte jusqu'aux détails
techniques — « message volumineux : le corps a été tronqué · 300 liens analysés sur 2 000 ».
Une analyse partielle qui se présenterait comme complète serait exactement l'affirmation que le §2.2
interdit. C'est la différence entre « je n'ai rien trouvé » et « je n'ai pas tout lu ».

Les valeurs sont larges à dessein : 64 ko de texte représentent une dizaine de milliers de mots, et
aucune fraude connue ne place son hameçon après trois cents liens.

## 2. Résilience au DOM de Gmail

Le DOM de Gmail change sans préavis et sans documentation. On ne peut pas empêcher ce changement ;
on peut refuser d'en dépendre par un seul point, et faire en sorte qu'une panne se diagnostique.

- **Deux sélecteurs de message** au lieu d'un — `data-message-id`, puis `data-legacy-message-id`.
- **Deux marqueurs de corps** — `.a3s`, puis `.ii`. Si aucun ne répond, le dernier message du fil est
  retenu tout de même : un marqueur renommé fait perdre une certitude, pas toute l'analyse.
- **Un diagnostic explicite.** Quand l'URL désigne une vue de message et que la sonde ne trouve
  rien, la console reçoit le sélecteur retenu, le nombre de candidats et de messages dépliés, et
  l'endroit à corriger. Sans cela, un sélecteur périmé rend l'extension muette d'une façon
  indiscernable d'une simple liste de messages.

La bannière ne peut pas annoncer cette panne : il n'y a justement plus d'élément où l'ancrer.

## 3. Campagne anti-faux-positifs

Le corpus légitime existant était propre — et construit pour l'être. Six messages légitimes ont donc
été écrits **pour faire tomber le moteur**, chacun visant la règle qui menaçait de le classer : un
avis d'imposition, un remboursement d'assurance, une relance interne urgente, une lettre passant par
un routeur absent de la liste ESP, une association hébergeant son formulaire sur une plateforme
gratuite, un transporteur réclamant de vrais frais de douane.

**Quatre des six sortaient au-dessus de `Prudence`, dont un en `Danger`.**

### Un bug, trois recalibrages

**`A1` signalait la Direction générale des Finances publiques comme usurpant son propre nom.** Le
catalogue cite l'hôte complet `dgfip.finances.gouv.fr` ; les règles comparent le domaine
enregistrable, `finances.gouv.fr`. L'égalité n'était jamais trouvée. C'est un bug, pas un réglage :
la comparaison porte désormais sur le domaine enregistrable des deux côtés, et l'index des marques
enregistre les deux formes.

**`C5` traitait deux domaines du même organisme comme étrangers.** `dgfip.finances.gouv.fr` renvoie
vers `impots.gouv.fr` à chaque avis. La règle reconnaît maintenant l'appartenance à une même marque.
Elle ne compte plus non plus les hébergeurs gratuits, que `C13` décrit déjà — les compter aux deux
endroits facturait deux fois le même fait, ce que le §7 reproche précisément aux signaux
d'authentification.

**`B5` classait suspect tout envoi passant par un routeur non listé.** Un DMARC valide clôt pourtant
la question : la politique publiée par le domaine affiché est satisfaite, et signer par un tiers est
alors un choix de son propriétaire. La règle se tait quand DMARC passe ; `B3` couvre l'échec.

**`E6` est passée de 32 à 15 points, `C13` de 30 à 20.** « Remboursement » et un montant précis sont
les mots d'un vrai courrier d'assureur ou d'un vrai avis d'imposition ; une association publie
réellement son formulaire sur une plateforme gratuite. Ces signaux restent des amplificateurs, ils
ne sont plus des quasi-verdicts.

Aucun seuil n'a été rabaissé pour faire passer un test. Les 21 fixtures légitimes tiennent
désormais sous `Prudence`, score maximal 30.

### La limite que la campagne a mise au jour

`malicious/e-social/e6-too-good.eml` est authentifié sur son propre domaine jetable et ne pointe que
vers lui-même : ses seuls signaux sont lexicaux — exactement ceux de
`legitimate/assurance-remboursement.eml`. Après recalibrage, les deux sortent à `Prudence`, avec le
même score.

Ce n'est pas un défaut du calibrage, c'est une information : **aucune règle implémentée ne les
sépare.** Ce qui les distingue est l'âge et le TLD du domaine — `C10`, encore au statut `planned`.
La fixture malveillante attend donc `Prudence`, et la note du corpus dit pourquoi. Regonfler `E6`
pour retrouver `Suspect` aurait fait retomber trois messages légitimes : ce serait acheter un test
vert au prix d'un faux positif.

## Ce que l'usage réel a ajouté

Les premiers messages réels ont produit trois faux positifs que le corpus synthétique ne pouvait
pas fabriquer, faute d'imagination sur les formes réellement employées.

**Une destination encodée dans le chemin, prise pour un décor.** Un lien de routeur de la forme
`l.exemple.com/l1/7850/<uuid>/http%3A%2F%2Flinkedin.com%2Fcompany%2Fexemple` était signalé par `C3`
comme plaçant la marque `linkedin.com` en décor. C'est l'inverse : `linkedin.com` est la
destination. La cause était en amont — `embeddedUrlsOf` ne cherchait l'URL encodée que dans les
paramètres de requête, jamais dans le chemin — et toutes les règles qui raisonnent sur la
destination effective en héritaient.

Corriger ce point a révélé le suivant : `C7` comptait alors chaque lien tracé, et une lettre qui
trace dix liens facturait dix fois le même fait. La règle regroupe désormais par domaine
redirecteur. `C5`, de son côté, ne signale plus un domaine du catalogue : le vrai `linkedin.com`
n'est contrôlé par aucun attaquant, et les imitations relèvent de `C1`, `C3` et `H2`.

**La comparaison d'hôtes, deuxième occurrence.** `A4` signalait `support@npmjs.com` avec une
enveloppe en `…@us-west-2-amazonses.npmjs.com`. Les deux adresses sont sous le même domaine
enregistrable : c'est un MAIL FROM personnalisé, c'est-à-dire la configuration *alignée* elle-même.
`A4` et `A7` comparent désormais le domaine enregistrable, comme `A1` depuis la correction
précédente. Le même bug s'était donc glissé à trois endroits, ce qui en fait moins une étourderie
qu'un défaut de vocabulaire : « domaine » ne veut rien dire tant qu'on n'a pas précisé lequel.

**Un trou dans le contrat de test, trouvé au passage.** Les `expectedRules` du corpus légitime
n'étaient vérifiées nulle part — seules les règles interdites et le plafond de niveau l'étaient.
Cinq fixtures déclaraient `A4` longtemps après qu'elle eut cessé de s'y déclencher. Un corpus qui
décrit un moteur qui n'existe plus ne protège de rien ; la vérification est désormais symétrique de
celle du corpus malveillant.

## Ce qui reste à faire, et qui ne peut pas être fait ici

La campagne a porté sur du courrier **synthétique réaliste**. Elle ne remplace pas une campagne sur
du courrier réel, qui suppose une vraie boîte aux lettres. Procédure proposée :

1. installer l'extension en mode développement et lire son courrier normalement pendant une semaine ;
2. relever chaque message légitime classé `Suspect` ou `Danger` — la console en donne le détail :
   niveau, score, règles déclenchées ;
3. pour chacun, ajouter une fixture dans `tests/fixtures/legitimate/` **avant** de toucher à une
   règle, en anonymisant adresses et identifiants ;
4. corriger la cause, jamais le symptôme : un bug de comparaison, un domaine manquant au catalogue,
   un poids trop élevé — dans cet ordre de préférence.

Le bouton « Ce message est légitime » sert entre-temps de soupape, et la page d'options rend chaque
exclusion visible et réversible.

## Conséquences sur les ADR précédents

Complète l'ADR 005 sans le contredire : la méthode — dériver les poids du contrat du corpus — reste
la même, mais le corpus s'est élargi et trois poids ont bougé. L'ADR 003 avait classé `C10` en
`planned` faute de source de données fiable sur l'âge des domaines ; la campagne montre qu'elle est
devenue le principal discriminant manquant.
