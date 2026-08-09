# Corpus de fixtures — extension anti-phishing

96 messages `.eml` servant de base de test au moteur de règles. Synthétiques, à l'exception
de quelques messages authentiques relevés en usage réel puis anonymisés — voir les ADR 011 et 012.
À déposer dans `tests/fixtures/`.

## Structure

```
malicious/
  a-identity/     7 fixtures   usurpation d'expéditeur
  b-auth/         5 fixtures   SPF / DKIM / DMARC / chaîne Received
  c-links/       11 fixtures   domaines sosies, URL trompeuses
  d-attachments/  5 fixtures   double extension, macros, HTML, archive, image disque
  e-social/       8 fixtures   urgence, IBAN, cartes cadeaux, OTP, appât, secret, menace
  f-evasion/      3 fixtures   texte invisible, tout-image, HTML obfusqué
  g-context/      4 fixtures   détournement de fil, marque, infrastructure, désinscription
  h-charset/     12 fixtures   caractères trompeurs (voir addendum catégorie H)
  scenarios/      5 fixtures   attaques complètes réalistes (multi-signaux)
parsing/          5 fixtures   quoted-printable, base64, MIME imbriqué, charsets hérités
legitimate/      30 fixtures   suite anti-faux-positifs
context/
  contacts.json                carnet de contacts et domaines connus
expectations.json              attentes de détection par fixture
```

57 règles couvertes — les 57 du registre. Le test `moteur — couverture du registre` échoue si l'une
d'elles ne se déclenche sur aucune fixture : une règle que rien ne déclenche n'est pas une règle
prudente, c'est une règle non vérifiée (ADR 008).

## Identifiants retirés — `C2`, `F2`, `F3`, `D2`

L'addendum catégorie H « remplace et absorbe » `C2`, `F2`, `F3` et généralise `D2`. Le corpus a été
patché en conséquence : ces quatre identifiants n'existent plus, ni en `expectedRules` ni en
`forbiddenRules`. Correspondance, pour qui lit le §6 de `docs/PROJET.md` :

| Retiré | Remplacé par | Surface |
|---|---|---|
| `C2` homoglyphes / IDN | `H2` + `H1` + `H7` | `link-domain`, `sender-domain` |
| `F2` caractères de largeur nulle | `H3` | `subject`, `body` |
| `F3` homoglyphes en texte visible | `H1` (+ `H2` si squelette de marque) | `subject`, `body` |
| `D2` inversion RTLO | `H4` | `attachment-filename` |

La gravité d'une règle `H` dépend de la surface : `H2` est couperet sur un domaine, pas sur un
sujet ; `H4` est couperet sur un nom de pièce jointe, ce qui préserve la sévérité que `D2` avait.
Voir `docs/adr/002-identifiants-categorie-h.md`.

Quatre fixtures ont changé de nom et de dossier, le dossier suivant la règle primaire :

| Avant | Après |
|---|---|
| `c-links/c2-homoglyph-idn` | `h-charset/h2-confusable-link-domain` |
| `d-attachments/d2-rtlo-filename` | `h-charset/h4-rtlo-filename` |
| `f-evasion/f2-zero-width` | `h-charset/h3-zero-width-lexical` |
| `f-evasion/f3-homoglyph-body` | `h-charset/h1-homoglyph-brand-text` |

## Conventions

- **Encodage** : CRLF, UTF-8, structure MIME valide — vérifié avec le parseur `email` de Python.
  **Deux exceptions volontaires** : `parsing/charset-iso-8859-1.eml` porte un corps en octets
  latin-1 bruts, non décodable en UTF-8, et `parsing/charset-windows-1252.eml` encode en
  quoted-printable des octets absents de latin-1 (`0x97`, `0x92`). Elles verrouillent le décodage
  par jeu de caractères déclaré. **Les lire en octets, jamais avec un décodage UTF-8.**
- **En-tête marqueur** : chaque fixture porte `X-Fixture: synthetic-test-data-do-not-use`.
  Aucune règle ne doit le lire ; il sert à identifier ces messages s'ils sortent du dépôt.
- **Adresses IP** : plages de documentation (RFC 5737 — `192.0.2.0/24`, `198.51.100.0/24`,
  `203.0.113.0/24`) pour tout ce qui est synthétique. Les fixtures tirées de courrier réel gardent
  les IP d'infrastructure de l'expéditeur ; voir la section sur l'anonymisation plus bas.
- **Domaines attaquants** : chaînes fictives avec des TLD réalistes (`.top`, `.icu`, `.xyz`),
  jamais contactées puisque l'analyse est hors ligne.
- **Domaines punycode** : ce sont de **vraies** valeurs, vérifiées par décodage —
  `xn--pypal-4ve.com` → `pаypal.com`, `xn--nov-industrie-y1k.fr` → `nova-industrie.fr`,
  `xn--microsft-sbh.com` → `microsoft.com`. Ne pas les modifier à la main.
- **Pièces jointes** : toutes des placeholders textuels inoffensifs. La fixture `d5` contient un
  formulaire HTML vide pointant vers `exemple.invalid`, sans script. Aucune fixture ne contient de
  charge active — elles testent la **structure** (nom, extension, type MIME), jamais un payload.
- **Comptes de référence** : utilisateur `guillaume.dubois@nova-industrie.fr`, collègue connue
  `Sophie Marchand`. Ces valeurs sont dans `context/contacts.json`.

### Anonymisation des fixtures tirées de courrier réel

Les fixtures de la campagne de la phase 6 sont dérivées de messages authentiquement reçus
(ADR [012](../../docs/adr/012-courrier-reel-premier-releve.md) à
[015](../../docs/adr/015-preheader-et-texte-non-rendu.md)). **Anonymiser le destinataire ne suffit
pas** — c'était l'erreur de la première passe, corrigée avant le dépôt public : l'en-tête `To:`
était bien remplacé, mais les corps gardaient des jetons vivants.

Ce qui doit être masqué dans un message réel, en plus de l'adresse du destinataire :

- **les liens signés par destinataire** — routeurs de clics, `c.gle`, `*.ct.sendgrid.net`,
  `r.sendinblue.com` ; certains sont des URL de paiement ou de facture encore valides ;
- **les identifiants de suivi** dans les paramètres de désinscription et de compteur ;
- **les identifiants de remise Gmail** — `X-Received`, l'`id` des `Received`, le `Message-ID`
  quand il vient du fournisseur ;
- **les enveloppes VERP** (`Return-Path` de la forme `3xxxx-...@*.bounces.google.com`), qui
  encodent l'adresse du destinataire ;
- **les données de facturation** — numéros de facture et de reçu, montants, intitulé d'abonnement,
  derniers chiffres du moyen de paiement ;
- **les comptes personnels cités dans le corps** — un nom d'utilisateur ou de dépôt suffit à
  relier la fixture à quelqu'un.

**Masquer en conservant longueur, classes de caractères et séparateurs.** Plusieurs règles
raisonnent sur la forme : `F5` compte les caractères d'un segment d'URL sans séparateur, `C4` sur
l'opacité d'un chemin de routeur. Un remplacement plus court ferait passer le test pour une
mauvaise raison.

Vérifier aussi les **commentaires du code et les ADR** : un jeton copié pour illustrer un cas y
survit au nettoyage des fixtures. Et si le dépôt a déjà été committé, le nettoyage de l'arbre de
travail ne suffit pas — l'historique porte encore les valeurs.

#### Ne pas partir d'une liste de jetons écrite à la main

C'est la leçon de la première tentative, qui a laissé passer la moitié de ce qu'elle prétendait
retirer. **Garder l'export d'origine et en extraire les candidats** : tout ce qui reste identique
entre la fixture et le vrai message est un résidu, par construction. Une liste écrite à la main ne
contient que ce qu'on a pensé à chercher.

Quatre pièges, tous rencontrés :

- **La casse.** `git log -S 'nm60640…'` rend zéro quand le fichier porte `NM60640…`. Chercher et
  remplacer **sans tenir compte de la casse**, et vérifier de même.
- **Le quoted-printable.** L'export d'origine encode `=` en `=3D` et coupe les longues lignes par
  `=\r\n`. Un jeton présent des deux côtés n'y est pas *littéralement* : extraire les candidats
  **aussi depuis une version décodée**.
- **Les fins de ligne.** Lire et écrire en **binaire**. Une lecture en mode texte convertit les
  CRLF et le corpus cesse de représenter le format sur le fil.
- **Le vocabulaire structurel.** Un masquage trop gourmand a transformé `multipart/alternative` en
  charabia et cassé la structure MIME. Un identifiant mélange presque toujours chiffres et lettres ;
  `Content-Disposition` et `alternative` n'en sont pas.

#### Le cinquième piège : réparer le masquage en l'annulant

La méthode « tout ce qui reste identique au vrai message est un résidu » a une bonne mémoire et un
mauvais discernement : elle a aussi masqué des sujets de campagne, des noms d'en-têtes
(`client-ip=`, `smtp.mailfrom=`) et des frontières MIME, qui sont identiques au vrai message sans
rien révéler de personne. Le commit `d1774ab` a voulu réparer ces dégâts et a restauré **quatre
fixtures dans leur état d'avant masquage** — ramenant avec elles ce que la passe avait
correctement retiré.

D'où l'épinglage par empreinte SHA-256 dans `tests/corpus-integrity.test.ts` : les treize fixtures
tirées du réel y sont figées. Aucune expression régulière ne pouvait tenir ce rôle — le masquage
conserve la forme, donc un jeton masqué ressemble trait pour trait à un jeton vivant. Quand une de
ces empreintes casse, **relire le fichier avant de la réécrire**, jamais l'inverse.

#### Adresses IP

Les messages **synthétiques** n'utilisent que les plages de documentation RFC 5737. Les fixtures
dérivées de courrier réel gardent en revanche les **IP d'infrastructure de l'expéditeur** — Google,
SendGrid, SES, LinkedIn, GitHub. Elles sont publiques, ne désignent personne, et les remplacer
retirerait le réalisme qui fait l'intérêt de ces fixtures pour la catégorie `B`. Ce qui doit
disparaître, ce sont les identifiants de **remise** : sauts internes du fournisseur, identifiants de
file, enveloppes VERP.

## Contrat de test

`expectations.json` décrit pour chaque fixture :

| Champ | Sens |
|---|---|
| `primaryRule` | règle ciblée par la fixture (`null` pour les scénarios et le parsing) |
| `expectedRules` | toutes les règles qui doivent produire un finding |
| `forbiddenRules` | règles qui ne doivent **jamais** se déclencher (essentiellement le corpus légitime) |
| `expectedLevel.min` / `.max` | encadrement du niveau de risque agrégé |
| `notes` | intention pédagogique et pièges de la fixture |

**Deux critères bloquants pour la Phase 2 :**

1. Chaque fixture `malicious/` produit au minimum sa `primaryRule`.
2. **Aucune fixture `legitimate/` ne dépasse le niveau `prudence`**, et aucune ne déclenche une
   règle listée dans ses `forbiddenRules`.

## Paires miroir

Huit couples ont été construits avec un thème et un lexique quasi identiques, seule
l'authentification ou l'infrastructure change. Ils mesurent la finesse du moteur, pas sa
sensibilité :

| Malveillant | Légitime | Ce que la paire vérifie |
|---|---|---|
| `scenarios/scenario-01-colis-laposte` | `transporteur-livraison` | notification de colis |
| `scenarios/scenario-03-impots-remboursement` | `admin-fiscal-legit` | remboursement fiscal, même montant |
| `scenarios/scenario-02-bec-virement` | `interne-collegue` | même personne, urgence réelle vs usurpée |
| `c-links/c7-open-redirect` | `newsletter-sendgrid` | URL imbriquée dans un paramètre |
| `a-identity/a4-return-path-mismatch` | `newsletter-sendgrid`, `linkedin-notification` | enveloppe ≠ en-tête visible |
| `h-charset/h3-invisible-chars` | `emoji-zwj-sequences`, `persan-zwnj` | caractères invisibles |
| `h-charset/h1-mixed-script-token` | `message-tout-grec` | mixage de scripts : mot vs message |
| `h-charset/h6-decorative-unicode` | `marketing-decoratif` | Unicode décoratif en objet |
| `e-social/e5-otp-request` | `code-2fa-legitime` | recevoir un code vs devoir le renvoyer |
| `e-social/e4-gift-cards` | `marketing-carte-cadeau` | mention d'une carte cadeau vs demande des codes |
| `f-evasion/f5-obfuscated-html` | `newsletter-image-base64` | base64 obfusqué vs image intégrée |

`code-2fa-legitime.eml` est le contre-exemple qui a coûté le plus cher à découvrir : tant qu'il
manquait, `E5` — règle couperet, 55 points — se déclenchait sur la seule phrase « votre code de
vérification », donc sur le courrier de double authentification de n'importe quelle banque. Voir
`docs/adr/008-calibrage-lexical-categorie-e.md`.

`newsletter-sendgrid.eml` est la fixture la plus importante du corpus : elle cumule
`Return-Path` sur un domaine tiers, `Message-ID` chez l'ESP, click-tracking avec URL encodée en
paramètre et pixel de suivi. Sans liste d'ESP légitimes, elle sera classée dangereuse — et
l'extension sera désinstallée dès la première newsletter.

## Points d'attention par catégorie

- **A1** : SPF, DKIM et DMARC **passent** — sur le domaine de l'attaquant. C'est le contre-exemple
  qui montre qu'une authentification valide ne dit rien de la légitimité.
- **B1 / B2** : construites pour isoler un seul mécanisme (SPF en échec mais DKIM aligné, donc
  DMARC passe). Un échec SPF isolé est fréquent en relais légitime et ne doit pas peser lourd.
- **B5** : SPF et DKIM passent mais sur un domaine non aligné avec le `From` — le cœur du concept
  d'alignement DMARC.
- **H4 sur `attachment-filename`** (ex-`D2`) : le nom de fichier est encodé en RFC 2047. Le
  caractère RTLO n'apparaît qu'après décodage : la règle doit s'appliquer sur le nom décodé, pas
  sur l'en-tête brut.
- **H2b** : sosie du domaine de l'utilisateur lui-même. Cible la plus dangereuse du corpus, car
  la victime reconnaît visuellement son propre domaine.
- **H3** : les caractères invisibles sont dans le sujet **et** le corps. La normalisation
  Unicode doit précéder l'analyse lexicale, sinon toutes les règles E deviennent contournables —
  mais elle doit intervenir **après** la détection, sinon la preuve est effacée.
  `h3-zero-width-lexical` attend `[H3, E2, G1]` comme `h3-invisible-chars`, mais avec un seul type
  d'invisible (`U+200B`) contre quatre : elle isole le cas le plus courant, l'autre couvre la
  variété. Toutes deux exigent `E2` — sans cette attente, rien ne vérifiait que la normalisation
  rend bien la règle lexicale de nouveau atteignable.
- **scenario-02** : aucun lien, aucune pièce jointe, authentification Outlook parfaitement valide.
  Seuls le carnet de contacts et le lexique permettent la détection. C'est le test qui départage
  un vrai moteur d'un simple vérificateur d'en-têtes.

## Exemple d'utilisation (Vitest)

```ts
import expectations from './fixtures/expectations.json';
import contacts from './fixtures/context/contacts.json';

describe.each(expectations.fixtures)('$file', (f) => {
  const email = parseEmail(readFileSync(`tests/fixtures/${f.file}`, 'utf8'));
  const { findings, level } = analyze(email, buildContext(contacts));
  const ids = findings.map((x) => x.ruleId);

  it.each(f.expectedRules)('déclenche %s', (r) => expect(ids).toContain(r));
  it.each(f.forbiddenRules)('ne déclenche pas %s', (r) => expect(ids).not.toContain(r));
  if (f.expectedLevel.max) it('reste sous le seuil', () =>
    expect(rank(level)).toBeLessThanOrEqual(rank(f.expectedLevel.max)));
});
```

## Campagne anti-faux-positifs — phase 6

Six fixtures légitimes ont été écrites **pour faire tomber le moteur**, chacune visant la règle qui
menaçait de la classer. Quatre y sont parvenues, dont une en `Danger`. Elles restent au corpus
comme garde-fous :

| Fixture | Ce qu'elle a fait tomber |
|---|---|
| `impots-echeance` | `A1` signalait la DGFiP comme usurpant son propre nom · `C5` traitait `impots.gouv.fr` comme étranger à `dgfip.finances.gouv.fr` |
| `newsletter-brevo` | `B5` classait suspect tout envoi passant par un routeur absent de la liste ESP |
| `association-adherents` | `C13` + `C5` comptaient deux fois le même hébergeur gratuit |
| `assurance-remboursement` | `E6` valait 32 points sur les mots d'un vrai courrier d'assureur |
| `transporteur-dedouanement` | idem, sur de vrais frais de douane |
| `rh-note-de-frais` | `E1` sur une relance interne réellement urgente — reste à `prudence`, ce qui est correct |

Détail des corrections dans `docs/adr/011-durcissement.md`. Le score légitime maximal du corpus est
de 30, sous le plafond `prudence` de 39.

## Extension du corpus

Une nouvelle règle s'accompagne d'au moins deux fixtures : un cas positif dans `malicious/` et,
si la technique a un équivalent légitime plausible, un contre-exemple dans `legitimate/`.
Une règle sans contre-exemple est une règle dont on ne connaît pas le taux de faux positifs.
