# ADR 008 — Calibrage des règles lexicales et dérogation de `E5`

**Statut :** accepté · **Date :** 2026-08-07 · **Phase :** 4 (clôture)

## Contexte

L'audit de fin de phase 4 est parti d'un constat de couverture : huit règles implémentées — `D6`,
`E4`, `E7`, `E9`, `F5`, `G3`, `G4`, `G5` — ne se déclenchaient sur **aucune** des 68 fixtures du
corpus. Elles passaient les tests parce que les seuls tests qui les concernaient vérifiaient
qu'elles ne plantent pas.

Deux défauts se cachaient derrière ce silence, dont un faux positif de niveau `Danger`.

## Défaut 1 — l'invariant du seuil n'était tenu par aucune règle

`make-lexical-rule.ts` documentait sa propre contrainte : *« Total minimal exigé. Toujours supérieur
au poids de l'entrée la plus lourde du lexique. »* C'est la transposition mécanique de la règle d'or
du §6 : **un seul mot-clé ne déclenche jamais un signal fort.**

Les neuf règles de la catégorie E l'enfreignaient :

| Règle | Seuil avant | Poids max du lexique | Seuil après |
|---|---|---|---|
| `E1` | 3 | 3 | 5 |
| `E2` | 4 | 4 | 5 |
| `E3` | 4 | 4 | 5 |
| `E4` | 4 | 4 | 5 |
| `E5` | 4 | 5 | 5 *(dérogation, voir plus bas)* |
| `E6` | 4 | 4 | 5 |
| `E7` | 3 | 3 | 4 |
| `E8` | 3 | 5 | 6 |
| `E9` | 4 | 5 | 6 |

Le cas grave est `E5`. Son lexique s'ouvrait sur :

```ts
{ pattern: /\bcode\s+(?:de\s+)?(?:verification|securite|confirmation)\b/, weight: 4, … }
```

Poids 4, seuil 4, poids de la règle 55, `isCritical`. La phrase « votre code de vérification »
suffisait donc à produire `Danger` — et c'est la phrase que toute banque, tout service, envoie à
chaque connexion. Le corpus ne l'a pas vu faute de fixture légitime de double authentification :
c'est le trou de couverture qui masquait le défaut, pas le hasard.

### Ce qui a été corrigé, et où

Le seuil n'était pas le bon levier pour `E5`. Le lexique mélangeait deux natures de formulations :

- **décrire un code** — « code de vérification », « code à usage unique », « double
  authentification » : universelles dans le courrier légitime ;
- **réclamer un code** — « communiquez-nous le code », « par retour de mail » : sans version
  innocente.

Le lexique `OTP` ne contient plus que la seconde nature. Chaque motif exige une construction
complète — un verbe de transmission **et** le mot « code » — et non un mot-clé. Les formulations
descriptives ont été supprimées plutôt que déplacées : la mention d'un code n'est pas un signal.

## Défaut 2 — les motifs emboîtés s'additionnaient

Indépendamment des seuils, `matchLexicon` additionnait les motifs qui décrivent **le même passage**.
Les lexiques en contiennent volontairement, pour graduer une formulation :

```
« confirmez votre mot de passe »  → 4
« votre mot de passe »            → 4
« mot de passe »                  → 2
```

Une seule phrase valait donc 10 points sur `E2`, quel que soit le seuil. La graduation devenait un
multiplicateur, et l'invariant restait inatteignable même avec un seuil relevé.

`matchLexicon` retient désormais, quand deux motifs se recouvrent dans le texte, **le plus lourd
seulement**. Un passage compte une fois. C'est ce qui rend l'invariant du seuil réellement
contraignant.

## Décision — la dérogation de `E5`, bornée par un test

`E5` reste une règle couperet qui se déclenche sur une entrée unique. C'est assumé et déclaré :
`singleHitIsEnough: true`. La justification n'est pas « cette combine est grave » — elle le serait
pour `A5` aussi — mais **la nature des entrées** : aucune n'est un mot-clé, chacune décrit une
demande de transmission complète.

Cette dérogation est encadrée par `tests/lexical-invariant.test.ts`, qui vérifie trois choses :

1. toute règle lexicale sans dérogation satisfait `threshold > max(poids)` ;
2. `E5` est la **seule** dérogation, et chacune de ses entrées cite le mot « code » *et* un verbe de
   transmission ;
3. cinq formulations légitimes de 2FA restent sous le seuil, quatre formulations frauduleuses le
   franchissent.

## Corrections du corpus

Onze fixtures existantes portaient une formulation unique là où le nouveau seuil exige une
combinaison. **Aucun seuil n'a été rabaissé pour faire passer un test** : les fixtures ont été
enrichies d'une seconde formulation réaliste — un délai qui accompagne une menace, une demande
d'identifiants qui accompagne une demande de mot de passe. Un message de fraude qui n'emploierait
qu'un seul de ces ressorts n'existe guère, et le corpus était sur ce point plus pauvre que la
réalité.

`h3-zero-width-lexical` attend désormais `E2` : la fixture existait pour prouver que la
normalisation Unicode précède l'analyse lexicale, sans jamais exiger la règle E que cette
normalisation rend possible.

Onze fixtures ont été ajoutées : huit cas positifs pour les règles jamais déclenchées, et trois
contre-exemples légitimes qui verrouillent les corrections —
`legitimate/code-2fa-legitime.eml` (le faux positif `Danger`),
`legitimate/marketing-carte-cadeau.eml` (`E4` sur une promotion),
`legitimate/newsletter-image-base64.eml` (`F5` sur une image intégrée).

## Ce que cela change pour la suite

Le §7 exigeait déjà qu'aucune fixture légitime ne dépasse `prudence`. Ce critère était vérifié, et
il était insuffisant : il ne dit rien des messages légitimes **absents** du corpus. Un corpus
légitime de 12 messages ne prouvait rien sur le courrier de 2FA, qui n'y figurait pas.

La leçon est reportée dans la campagne de phase 6 : une règle qui ne se déclenche sur aucune fixture
n'est pas une règle prudente, c'est une règle non vérifiée. Le test
`moteur — couverture du registre` échoue désormais si une règle du registre ne se déclenche nulle
part.

## Ce que cette décision ne garantit pas

Les seuils relevés valent sur 79 fixtures synthétiques et 15 messages légitimes. Ils déplacent le
compromis vers le faux négatif — une fraude qui n'emploierait qu'un seul ressort lexical passe
désormais sous le seuil. C'est le sens du principe non négociable n°5, et la campagne de phase 6
sur du courrier réel dira si le curseur est au bon endroit. Complète l'ADR 005 sans le contredire :
les poids des règles n'ont pas bougé, seuls les seuils lexicaux et le mode de comptage.
