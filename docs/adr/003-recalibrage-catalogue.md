# ADR 003 — Recalibrage du catalogue

**Statut :** accepté, non implémenté · **Date :** 2026-08-06 · **Phase :** 0

Points du catalogue §6 jugés infaisables, mal calibrés ou contradictoires avec les principes du §2.
Le §10 demande de le dire plutôt que de livrer une détection approximative. **Consigné ici, appliqué
en phases 2 et 4.**

## Bloquants

### `C14` quishing contredit le principe « 100 % local »

Décoder un QR code demande les pixels de l'image. Gmail bloque les images distantes par défaut et
proxifie le reste : obtenir ces pixels suppose une requête réseau sortante, que le §2.1 interdit.

**Décision :** périmètre réduit aux images **inline/CID** présentes dans le MIME, décodables hors
ligne. Un QR code en image distante reste non analysé. Ce trou est assumé et documenté au glossaire,
il n'est pas silencieux.

### `B3` DMARC casse sur les listes de diffusion

Un message relayé par une mailing list casse SPF et souvent DMARC — c'est le fonctionnement normal
du relais, pas une fraude. `B3` étant couperet, chaque message GitHub ou Google Groups partirait en
`danger`. C'est exactement le scénario de désinstallation décrit au §2.5.

Les en-têtes **ARC** (`ARC-Authentication-Results`, que Gmail pose) et `List-Id` n'apparaissent nulle
part dans le catalogue.

**Décision :** ARC et `List-Id` entrent au catalogue en phase 2, en même temps que `B1`–`B5`. Un
échec DMARC couvert par une chaîne ARC valide et un `List-Id` cohérent ne déclenche pas le couperet.
Une fixture de message de liste est à ajouter à `legitimate/`.

## Recalibrages

### `C1` — distance de Damerau-Levenshtein ≤ 2 trop laxiste

Sur une marque de cinq lettres, un seuil de 2 accepte des domaines légitimes sans rapport.

**Décision :** seuil proportionnel (≤ 1 jusqu'à 6 caractères, ≤ 2 au-delà), exclusion préalable par
la liste de domaines légitimes, et `C1` rétrogradée en **règle de confirmation**. `H2` — égalité de
squelettes UTS #39 — est strictement plus précise et porte la détection de sosie.

### `B4` — la classification d'IP est infaisable hors ligne

« Premier saut depuis un IP résidentiel ou un hébergeur atypique » demande une base GeoIP/ASN, donc
du réseau au runtime ou plusieurs mégaoctets embarqués.

**Décision :** ne garder que la partie **structurelle**, vérifiable hors ligne — horodatages
incohérents entre sauts, chaîne anormalement courte, sauts manifestement forgés — au niveau `info`.
La classification d'IP est abandonnée.

### `G3` / `G4` — muettes au démarrage à froid

Elles dépendent du carnet de contacts appris, vide à l'installation. Concrètement : silencieuses
pendant des semaines, alors qu'elles comptent parmi les règles les plus utiles.

**Décision à prendre en phase 4** : assumer la montée en charge lente, ou amorcer le carnet sur les
N derniers messages — ce qui suppose N requêtes supplémentaires et doit rester un opt-in explicite.

### `E10` — qualité de langue, hors v1

Le §6 la donne déjà comme faible et désactivable. C'est un proxy de l'origine géographique et du
niveau d'études de l'expéditeur, et son taux de faux positifs est le pire du catalogue.

**Décision :** hors moteur en v1. Sa place est le glossaire, en tant que combine expliquée.

### Budget de 150 ms — à mesurer en phase 2, pas en phase 6

Le coût dominant est `Intl.Segmenter` appliqué aux huit surfaces de la catégorie H, plus le parsing
MIME d'un message à pièces jointes lourdes.

**Décision :** budget scindé — parsing et catégories A/B/C synchrones sous 150 ms pour la bannière,
catégorie H calculée à l'ouverture du panneau de détail. Mesure instrumentée dès la phase 2.

## Couverture de test manquante

Dix règles du catalogue n'ont aucune fixture : `C10`, `C14`, `E4`, `E7`, `E9`, `E10`, `F5`, `G3`,
`G4`, `G5`. Le principe 5 de `CLAUDE.md` impose un contre-exemple par règle ajoutée. Ces fixtures
sont à écrire au moment d'implémenter chaque règle — pas avant, pour ne pas figer des attentes sur
une détection non conçue.
