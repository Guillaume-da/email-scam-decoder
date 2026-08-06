# Addendum — Catégorie H : caractères trompeurs

> À insérer dans le master prompt après le §6 (catalogue des combines).
> Remplace et absorbe les règles `C2`, `F2` et `F3`, et généralise `D2`.

---

## H.0 — Pourquoi c'est un sous-système et pas une règle

L'approche naïve consiste à écrire une table `{ 'а': 'a', 'о': 'o', 'р': 'p' }` et à signaler tout
mélange latin/cyrillique. Elle échoue sur trois plans :

- **Couverture** : les substituts ne sont pas seulement cyrilliques. Grec (ο ν ρ), arménien (օ ց),
  cherokee (Ꭺ Ꭼ), syllabaires autochtones canadiens (ᑕ), lisu, copte, pleine chasse (ｐａｙｐａｌ),
  alphanumériques mathématiques (𝗽𝗮𝘆𝗽𝗮𝗹), petites capitales (ᴘᴀʏᴘᴀʟ), chiffres (paypa1),
  et les confusions **multi-caractères** : `rn`→`m`, `cl`→`d`, `vv`→`w`, `ll`→`ll`.
- **Faux positifs** : un message entièrement en grec, un mot persan contenant un U+200C
  grammaticalement obligatoire, un emoji famille assemblé avec des U+200D, un objet marketing en
  gras Unicode — tous déclenchent une détection naïve.
- **Pédagogie** : dire « caractère suspect détecté » n'apprend rien. Il faut pouvoir montrer
  *quel* caractère, *à quoi* il ressemble, et *ce que la chaîne serait* une fois démasquée.

La base de référence est **UTS #39 (Unicode Security Mechanisms)**, qui fournit exactement les
outils nécessaires : la table `confusables.txt`, l'algorithme de *skeleton*, la détection de
mixage de scripts par `Script_Extensions`, et les *niveaux de restriction*.

---

## H.1 — Les deux primitives à implémenter

### Le squelette (UTS #39 §4)

```
skeleton(X) = NFD( map_confusables( NFD(X) ) )
```

Deux chaînes sont confusables si et seulement si leurs squelettes sont égaux. C'est la primitive
la plus utile du sous-système : elle transforme la question floue « ce domaine ressemble-t-il à
PayPal ? » en une comparaison d'égalité exacte.

`skeleton("pаypal.com")` (а cyrillique) → `"paypal.com"` → égal au squelette de la marque, alors
que les chaînes brutes diffèrent. **Confusable + différent = usurpation.**

### Le script résolu d'un token

Pour chaque caractère, prendre `Script_Extensions` (et non `Script`, sinon les caractères partagés
cassent tout). Le script résolu d'un token est l'**intersection** de ces ensembles, en ignorant
`Common` et `Inherited`. Intersection vide → token multi-script.

Le point décisif : **on raisonne au niveau du token, jamais du message.** Un message peut
légitimement contenir du grec, du latin et de l'arabe ; un *mot* qui mélange cyrillique et latin
n'a pratiquement aucune justification légitime.

---

## H.2 — Règles

| ID | Détection | Gravité |
|---|---|---|
| `H1` | **Mixage de scripts dans un même mot** — intersection des `Script_Extensions` vide sur un token | haute |
| `H2` | **Squelette identique à une cible connue, chaîne différente** — marque, contact connu, domaine de l'utilisateur, ou autre domaine du même message | **couperet** si la cible est une marque ou le domaine de l'utilisateur |
| `H3` | **Caractères invisibles dans le texte visible** — catégorie `Cf` hors exceptions (§H.4) | moyenne |
| `H4` | **Contrôles bidirectionnels d'override** — `U+202D/202E` (LRO/RLO) et `U+202C` hors contexte RTL réel | haute |
| `H5` | **Caractères de tag** `U+E0000–E007F` ou séquences anormales de sélecteurs de variante — ASCII invisible transporté dans le texte | haute |
| `H6` | **Unicode décoratif** — alphanumériques mathématiques, pleine chasse, petites capitales, encerclés, dans le sujet ou le nom affiché | faible |
| `H7` | **Domaine punycode** `xn--` — signal en soi, et déclencheur du décodage préalable | faible seul |
| `H8` | **Empilement de marques combinantes** — plus de 2 diacritiques par lettre de base | faible |

`H4` absorbe et généralise `D2` : le même caractère `U+202E` s'applique aux noms de pièces jointes
**et** au corps du message (attaque de type *Trojan Source*). Une seule implémentation, deux
surfaces d'application.

---

## H.3 — Surfaces d'analyse

Le sous-système s'applique à **huit surfaces**, pas seulement aux domaines — c'est l'erreur la plus
fréquente des implémentations existantes :

1. domaine de l'expéditeur (après décodage punycode)
2. nom affiché de l'expéditeur
3. sujet
4. corps textuel visible
5. texte d'ancre des liens
6. domaines des liens (après décodage punycode)
7. noms de pièces jointes (après décodage RFC 2047)
8. adresses e-mail citées dans le corps

**Ordre imposé** : décoder (punycode, RFC 2047, quoted-printable/base64) → analyser → puis
seulement normaliser pour les autres règles. Une normalisation trop précoce efface la preuve ;
`H3` doit voir les caractères invisibles que les règles `E` ne doivent surtout pas voir.

## H.4 — Cibles de comparaison pour H2

Par ordre de gravité décroissante :

1. le **domaine de l'utilisateur** — un sosie du domaine interne est le cas le plus dangereux :
   la victime reconnaît visuellement son propre domaine ;
2. les **marques du catalogue** ;
3. les **contacts et domaines connus** du carnet appris ;
4. les **autres domaines présents dans le même message** — un message contenant à la fois
   `banque-meridien.fr` et son sosie trahit l'attaque par sa propre incohérence.

## H.5 — Exclusions obligatoires

Sans ces exclusions, le sous-système est inutilisable :

| Cas | Pourquoi c'est légitime |
|---|---|
| `U+200D` (ZWJ) et `U+FE0F` en séquence emoji | assemblage standard des emoji composés : famille, drapeau, métier |
| `U+200C` (ZWNJ) en persan, ourdou, hindi, pachto | **grammaticalement obligatoire**, pas décoratif |
| `U+00AD` (trait d'union conditionnel) en gabarit de newsletter | césure typographique courante |
| Isolats `U+2066–2069` (LRI/RLI/FSI/PDI) en texte RTL | mécanisme moderne et correct — contrairement aux overrides `H4` |
| 1 à 2 marques combinantes par lettre | français, vietnamien, grec polytonique |
| Message entièrement dans un script non latin | mixage au niveau du message, jamais du mot |
| Unicode décoratif chez un expéditeur connu et authentifié | marketing légitime — `H6` reste au niveau `info` |

## H.6 — Données : génération au build, pas au runtime

`confusables.txt` fait plusieurs milliers d'entrées. Élaguée aux caractères confusables avec
`[a-z0-9.-]`, la table tombe à quelques centaines d'entrées, soit quelques kilo-octets.

Écris un script `scripts/build-confusables.ts` qui, **au moment du build uniquement**, récupère
`confusables.txt` et `IdentifierStatus.txt` depuis le répertoire public Unicode, élague, et émet un
module TypeScript committé dans le dépôt. Le runtime ne fait aucune requête réseau — la promesse
« 100 % local » du §2 reste intacte. Documente la version d'Unicode utilisée dans l'en-tête du
fichier généré.

## H.7 — Implémentation de référence

```ts
const SCRIPTS = ['Latin','Cyrillic','Greek','Han','Arabic','Hebrew','Hiragana',
  'Katakana','Hangul','Cherokee','Armenian','Coptic','Canadian_Aboriginal',
  'Lisu','Thai','Devanagari','Bengali','Tamil','Georgian'] as const;

const SCRIPT_RE = new Map(SCRIPTS.map(s =>
  [s, new RegExp(`\\p{Script_Extensions=${s}}`, 'u')]));

/** Ensemble des scripts d'un caractère, hors Common/Inherited. */
function scriptsOf(ch: string): Set<string> {
  const out = new Set<string>();
  for (const [name, re] of SCRIPT_RE) if (re.test(ch)) out.add(name);
  return out;
}

/** Un token mélange-t-il des scripts ? Intersection vide = oui. */
export function isMixedScript(token: string): boolean {
  let acc: Set<string> | null = null;
  for (const ch of token) {
    const s = scriptsOf(ch);
    if (s.size === 0) continue;              // Common / Inherited : neutre
    if (acc === null) { acc = s; continue; }
    acc = new Set([...acc].filter(x => s.has(x)));
    if (acc.size === 0) return true;
  }
  return false;
}

/** UTS #39 §4 — squelette de confusabilité. */
export function skeleton(s: string): string {
  const nfd = s.normalize('NFD');
  let mapped = '';
  for (const ch of nfd) mapped += CONFUSABLES.get(ch) ?? ch;  // table générée au build
  return mapped.normalize('NFD');
}

export function isConfusableWith(a: string, b: string): boolean {
  return a !== b && skeleton(a) === skeleton(b);
}
```

La segmentation en tokens utilise `Intl.Segmenter` avec `granularity: 'word'` — pas de découpage
sur les espaces, qui échoue sur les écritures sans séparateur.

## H.8 — Restitution à l'utilisateur

C'est ici que la fonctionnalité prend sa valeur pédagogique. Trois éléments :

**Le surlignage caractère par caractère.** Le token suspect est affiché en conservant la chaîne
d'origine, chaque caractère trompeur étant surligné et survolable :
`p[а]ypal.com` → au survol : `U+0430 CYRILLIC SMALL LETTER A — attendu : « a » U+0061 LATIN SMALL LETTER A`.

**Le basculement « démasquer ».** Un interrupteur qui affiche la chaîne avec les caractères
substitués remplacés par leur prototype et les invisibles rendus visibles sous forme de pastilles :

```
Affiché    :  pаypal.com                    Votre mot de p‌asse
Démasqué   :  p[CYRILLIQUE а]ypal.com       Votre mot de p[U+200B]asse
```

C'est ce basculement qui produit le déclic : l'utilisateur voit de ses propres yeux que ce qu'il
lit n'est pas ce qui est écrit.

**Le texte reconstitué**, pour `H4` et `H5` : afficher ce que le contrôle bidirectionnel inverse
réellement, ou le contenu ASCII transporté par les caractères de tag.

## H.9 — Fixtures

Douze fixtures ajoutées au corpus, dont **quatre contre-exemples légitimes** sans lesquels la
fonctionnalité sera calibrée trop agressivement :

| Fixture | Rôle |
|---|---|
| `h1-mixed-script-token` | cyrillique dans un mot latin, sur trois surfaces |
| `h2-confusable-brand-domain` | `xn--pypal-4ve.com` → `pаypal.com` (valeur punycode vérifiée) |
| `h2b-confusable-internal-domain` | `xn--nov-industrie-y1k.fr` → sosie du domaine de l'utilisateur |
| `h3-invisible-chars` | ZWSP, SHY, WJ et BOM dans les mots-clés surveillés |
| `h4-bidi-override-body` | Trojan Source appliqué au corps du message |
| `h5-tag-chars-smuggling` | ASCII invisible en caractères de tag |
| `h6-decorative-unicode` | alphanumériques mathématiques en objet et nom affiché |
| `h8-combining-marks` | empilement de diacritiques |
| `emoji-zwj-sequences` | **contre-exemple `H3`** — ZWJ et VS16 légitimes |
| `persan-zwnj` | **contre-exemple `H3`** — ZWNJ grammatical |
| `marketing-decoratif` | **contre-exemple `H6`** — gras Unicode chez un expéditeur authentifié |
| `message-tout-grec` | **contre-exemple `H1`** — mixage au niveau du message, pas du mot |

Critère d'acceptation : les quatre contre-exemples ne déclenchent **aucune** règle `H` au-delà
du niveau `info`, et aucun ne dépasse `prudence`.
