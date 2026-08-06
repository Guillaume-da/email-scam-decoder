# ADR 002 — Identifiants de la catégorie H et champ `surface`

**Statut :** accepté · **Date :** 2026-08-06 · **Phase :** 0

## Contexte

Deux documents se contredisent. `docs/addendum-h-caracteres-trompeurs.md` annonce que la catégorie H
« remplace et absorbe » les règles `C2`, `F2`, `F3` et généralise `D2`. Le §6 de `docs/PROJET.md`
continue de les lister, et le corpus livré les traitait comme des règles vivantes **à côté** de
`H1`–`H8`, de façon incohérente d'une fixture à l'autre :

| Fixture | Règles attendues |
|---|---|
| `c-links/c2-homoglyph-idn` | `C2`, `C4`, `C5`, `F3` — aucune règle `H` |
| `h-charset/h2-confusable-brand-domain` | `H2`, `H1`, `H7`, `C5` — aucun `C2` |
| `h-charset/h3-invisible-chars` | `H3` **et** `F2` |
| `f-evasion/f3-homoglyph-body` | `F3` seul |

Deux domaines homoglyphes, deux jeux d'identifiants différents. Ce n'est pas un détail de
documentation : le double-comptage `H3` + `F2` fausse le score agrégé et le compteur de la bannière
(« 3 signaux détectés » pour un seul fait), et la suite de tests se contredit elle-même.

## Décision

**L'addendum fait foi.** `C2`, `F2`, `F3` et `D2` sont retirés du registre. Le corpus est patché.

Une contrepartie apparaît immédiatement : `D2` était couperet au §7, alors que l'addendum ne donne
à `H4` qu'une gravité « haute ». Absorber `D2` dans `H4` sans autre changement dégraderait la
détection d'un `facture.pdf.exe` masqué par RTLO.

**D'où l'ajout d'un champ `surface` au type `Finding`** (`src/types/finding.ts`), reprenant les huit
surfaces du §H.3 :

```ts
type Surface =
  | 'sender-domain' | 'display-name' | 'subject' | 'body'
  | 'anchor-text' | 'link-domain' | 'attachment-filename' | 'body-address';
```

La gravité d'une règle dépend de la règle **et** de la surface :

| Règle | Surface | Gravité | Pourquoi |
|---|---|---|---|
| `H2` | `sender-domain`, `link-domain` | **couperet** | §H.2 — sosie de domaine, cas le plus dangereux |
| `H2` | `subject`, `body` | haute, non couperet | sinon toute newsletter citant une marque en Unicode décoratif part en `danger` |
| `H4` | `attachment-filename` | **couperet** | préserve la sévérité que `D2` portait au §7 |
| `H4` | `body` | haute | Trojan Source dans le corps |

Sans ce champ, l'arbitrage n'est pas exprimable et l'absorption coûte de la détection.

## Correspondance

Pour qui lit le §6 de `docs/PROJET.md`, qui conserve les anciens identifiants :

| Retiré | Remplacé par | Surface |
|---|---|---|
| `C2` homoglyphes / IDN | `H2` + `H1` + `H7` | `link-domain`, `sender-domain` |
| `F2` caractères de largeur nulle | `H3` | `subject`, `body` |
| `F3` homoglyphes en texte visible | `H1` (+ `H2` si squelette de marque) | `subject`, `body` |
| `D2` inversion RTLO | `H4` | `attachment-filename` |

## Périmètre du patch — 16 fixtures, sans recouvrement

**10 fixtures légitimes, traitées en priorité.** Une règle interdite qui n'existe plus rend le test
vert par accident : la garantie anti-faux-positifs du §7 devient invérifiable sans que rien ne le
signale. Substitutions dans `forbiddenRules` : `C2` → `H1`+`H2`+`H7` · `F2` → `H3` · `F3` → `H1` ·
`D2` → `H4`. `persan-zwnj` et `message-tout-grec` absorbent sans ajout.

**4 fixtures perdent leur `primaryRule`**, et sont renommées et déplacées vers `h-charset/`, le
dossier suivant la règle primaire :

| Avant | Après | Primaire | `expectedRules` |
|---|---|---|---|
| `c-links/c2-homoglyph-idn` | `h-charset/h2-confusable-link-domain` | `C2` → `H2` | `H2`, `H1`, `H7`, `C4`, `C5` |
| `d-attachments/d2-rtlo-filename` | `h-charset/h4-rtlo-filename` | `D2` → `H4` | `H4`, `D3`, `G1` |
| `f-evasion/f2-zero-width` | `h-charset/h3-zero-width-lexical` | `F2` → `H3` | `H3`, `G1` |
| `f-evasion/f3-homoglyph-body` | `h-charset/h1-homoglyph-brand-text` | `F3` → `H1` | `H1`, `H2`, `G1` |

Le choix de la règle primaire suit le contenu réel. `c2` porte `href="https://xn--pypal-4ve.com/signin"`
avec l'ancre `раypal.com` (а cyrillique) : squelette égal à `paypal.com` sur surface `link-domain`,
donc `H2` couperet, et le niveau `danger` attendu est préservé. `f3` porte `РауРаl` en sujet et
corps : même squelette, mais surfaces `subject` et `body` — d'où `H1` en primaire, le couperet
restant réservé aux surfaces de domaine.

**2 fixtures en double-comptage.** `h3-invisible-chars` perd `F2` → `[H3, E2, G1]`.
`scenario-04-m365-identifiants` perd `C2` → `[A1, H1, H2, H7, C4, C5, D5, E1, E2, G1]`.

Après patch : 66 fixtures, **49 règles couvertes** contre 53.

## Garde-fou

`tests/corpus-integrity.test.ts` échoue si un identifiant retiré réapparaît, si `expectations.json`
et le disque divergent, ou si une fixture `malicious/` hors scénarios n'a pas de règle primaire.
La vérification « tout identifiant cité existe au registre » est écrite mais neutralisée tant que
`RULE_IDS` est vide ; elle prend effet dès la première règle de la phase 2.

## Reste à traiter

`h3-zero-width-lexical` est devenue un sous-ensemble strict de `h3-invisible-chars`
(`[H3, G1]` ⊂ `[H3, E2, G1]`) : elle n'ajoute plus de couverture et pourra être fusionnée.
