# Master prompt — Extension Chrome « Décodeur d'arnaques par e-mail »

> À déposer dans le dépôt sous `docs/PROJET.md`, référencé depuis `CLAUDE.md`
> par un chemin simple (sans `@`, qui en ferait un import chargé à chaque session).

---

## 1. Contexte et intention

Je veux construire une extension Chrome (Manifest V3) qui analyse l'e-mail actuellement ouvert dans une webmail et **affiche les signaux de fraude détectés en les expliquant pédagogiquement**.

L'objectif n'est pas de rendre un verdict binaire "spam / pas spam" — Gmail le fait déjà. L'objectif est **d'éduquer l'utilisateur** : lui montrer concrètement quelle technique d'arnaque est employée, avec les valeurs réelles extraites du message, une explication de la combine, et ce que l'attaquant cherche à obtenir.

Exemple type de ce que l'extension doit produire :

> ⚠️ **L'adresse de réponse est différente de l'expéditeur**
> Expéditeur affiché : `service-client@laposte.fr`
> Adresse qui recevra votre réponse : `dossier9982@mail-suivi.top`
> **La combine :** l'attaquant falsifie le champ « De » pour paraître légitime, mais place une autre adresse en « Répondre à ». Vous croyez répondre à La Poste, votre réponse part chez lui.
> **Ce qu'il cherche :** engager une conversation pour vous soutirer des informations ou un paiement.
> **À faire :** ne répondez pas. Contactez l'organisme via son site officiel tapé à la main.

---

## 2. Principes non négociables

1. **100 % local.** Aucune donnée d'e-mail ne quitte le navigateur. Aucun appel réseau sortant par défaut. Toute fonctionnalité nécessitant un service externe (réputation de domaine, whois, âge du domaine) est **désactivée par défaut** et fait l'objet d'un opt-in explicite dans les options.
2. **Jamais de faux rassurement.** L'extension ne dit jamais « cet e-mail est sûr ». Au mieux : « aucun signal détecté — cela ne garantit pas la légitimité ».
3. **Aucune action destructive.** L'extension ne supprime pas, ne bloque pas, ne répond pas, ne déplace rien. Elle informe, point.
4. **Pédagogie avant score.** Chaque signal détecté doit être explicable en français simple à quelqu'un de non technique. Le score n'est qu'un résumé.
5. **Faux positifs = échec produit.** Une extension qui crie au loup sur chaque newsletter sera désinstallée. Voir §7 sur la gestion des expéditeurs légitimes.
6. **Pas de jugement sur la personne.** On décrit une technique, on ne dit jamais « vous avez failli vous faire avoir ».

---

## 3. Stack technique imposée

- **WXT** (framework d'extension) + **TypeScript strict** — si tu juges CRXJS + Vite plus adapté, argumente avant de trancher.
- **React 18** + **Tailwind CSS** pour toutes les UI (bannière injectée, panneau, options, glossaire).
- **Vitest** pour les tests unitaires du moteur de règles.
- **postal-mime** (ou équivalent, à valider) pour le parsing MIME/RFC 822.
- **Zod** pour valider les structures parsées.
- `chrome.storage.local` pour les préférences, la liste d'exclusion et le carnet de contacts appris.
- **Aucune dépendance lourde** côté content script : le bundle injecté doit rester léger.
- Cible : **Gmail web** uniquement (`mail.google.com`). L'architecture passe par un adaptateur par webmail (`WebmailAdapter`, `src/adapters/registry.ts`), mais Outlook Web n'en aura pas : son plan de données n'est pas authentifié par les cookies, il exige un jeton OAuth que seule sa page détient. Mesuré et tranché en **ADR 018**.

---

## 4. Phase 0 obligatoire — spike d'accès au message brut

**Ne code rien d'autre avant d'avoir tranché ce point.** Toute la valeur de l'extension dépend de l'accès aux en-têtes bruts, et le DOM de Gmail seul ne les expose pas.

Trois options à évaluer et à documenter dans `docs/adr/001-acces-message.md` :

| Option | Principe | Avantages | Risques à vérifier |
|---|---|---|---|
| **A — fetch `view=om`** | Depuis le content script, requête same-origin vers l'URL « Afficher l'original » de Gmail avec les cookies de session | Aucun OAuth, aucun scope, aucune vérification Google | Extraction fragile des identifiants (`ik`, `permmsgid`), dépend d'un comportement non documenté |
| **B — Gmail API + `chrome.identity`** | OAuth2, scope `gmail.readonly` ou `gmail.metadata` | Stable, documenté, structuré | Scopes **restreints** : publication publique sur le Chrome Web Store = vérification Google + audit de sécurité annuel (CASA). Vérifie l'état actuel de cette exigence avant de trancher. |
| **C — DOM seul** | Scraping du rendu Gmail | Trivial | Pas d'en-têtes d'authentification → on perd la moitié des règles |

**Recommandation à challenger :** A pour la v1 (usage perso / distribution restreinte), avec une abstraction `MessageSource` permettant de basculer sur B sans réécrire le moteur.

Livrable de la phase 0 : un POC minimal qui, sur un e-mail Gmail ouvert, log en console le message brut RFC 822 complet. **Stop, on en discute avant la suite.**

---

## 5. Architecture cible

```
src/
  entrypoints/
    content/          # injection UI + détection du message ouvert
    background/       # service worker : orchestration, storage
    popup/            # état, réglages rapides
    options/          # préférences, exclusions, glossaire complet
  core/
    parsing/          # raw -> ParsedEmail (headers, corps, liens, PJ)
    rules/            # une règle = un fichier, une fonction pure
      registry.ts
      a-identity/
      b-auth/
      c-links/
      d-attachments/
      e-social/
      f-evasion/
      g-context/
    scoring/          # agrégation findings -> RiskAssessment
    knowledge/        # catalogue pédagogique (textes FR/EN par règle)
  adapters/
    registry.ts       # quel adaptateur pour quel hôte — le seul endroit qui choisit
    gmail/            # sélecteurs DOM, extraction ids, point d'injection
    cache/            # cache des bruts, commun à tous les adaptateurs
  ui/                 # composants React partagés
  types/
tests/
  fixtures/
    malicious/*.eml
    legitimate/*.eml  # anti-faux-positifs, tout aussi important
```

### Types pivots

```ts
type ParsedEmail = {
  headers: Record<string, string[]>;
  from: { display: string | null; address: string; domain: string };
  replyTo: Address[]; returnPath: string | null;
  to: Address[]; cc: Address[];
  subject: string;
  messageId: string | null;
  inReplyTo: string | null; references: string[];
  auth: { spf: AuthResult; dkim: AuthResult; dmarc: AuthResult };
  received: ReceivedHop[];
  bodyText: string; bodyHtml: string | null;
  links: ExtractedLink[];       // { anchorText, href, hrefDomain, isVisible }
  attachments: AttachmentMeta[]; // { filename, mimeType, size }
  images: ImageMeta[];
};

type Finding = {
  ruleId: string;
  category: RuleCategory;
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical';
  weight: number;
  evidence: Array<{ label: string; value: string }>; // valeurs réelles à afficher
  confidence: number; // 0-1, pondère le poids
};

type Rule = {
  id: string;
  category: RuleCategory;
  defaultSeverity: Severity;
  weight: number;
  isCritical?: boolean; // force le niveau Danger à lui seul
  detect(email: ParsedEmail, ctx: AnalysisContext): Finding[];
};
```

`AnalysisContext` porte le carnet de contacts appris, la liste d'exclusion utilisateur, la liste des ESP légitimes et les préférences.

**Contrainte forte :** chaque règle est une **fonction pure**, testable avec un `.eml` en entrée, sans aucune dépendance au DOM ni à Chrome.

---

## 6. Catalogue des combines à détecter

C'est le cœur du produit. Chaque entrée = une règle + une fiche pédagogique dans `core/knowledge`.

### A — Usurpation de l'expéditeur

| ID | Combine | Détection |
|---|---|---|
| `A1` | **Nom affiché trompeur** — le nom affiché cite une marque absente du domaine réel | tokeniser le display name, comparer aux marques connues et au domaine du From |
| `A2` | **Nom affiché = une autre adresse e-mail** (`"contact@impots.gouv.fr" <x@ru-mail.top>`) | regex e-mail dans le display name ≠ adresse réelle → **critique** |
| `A3` | **Reply-To divergent** — vous répondez à quelqu'un d'autre | domaine `Reply-To` ≠ domaine `From` (hors ESP connus) |
| `A4` | **Return-Path divergent** — enveloppe ≠ en-tête visible | idem, pondération faible car normal chez les routeurs légitimes |
| `A5` | **Usurpation d'un contact connu** (fraude au président, faux collègue) | display name présent au carnet de contacts, adresse différente → **critique** |
| `A6` | **Auto-usurpation** — prétend venir de votre propre domaine, reçu de l'extérieur | comparer domaine From au domaine du compte + chaîne Received |
| `A7` | **Message-ID incohérent** | domaine du Message-ID ≠ domaine From — poids faible, très bruyant |

### B — Authentification technique

| ID | Combine | Détection |
|---|---|---|
| `B1` | **SPF en échec** — le serveur émetteur n'est pas autorisé par le domaine | `Authentication-Results: spf=fail/softfail` |
| `B2` | **DKIM absent ou invalide** — la signature du domaine manque ou ne colle pas | `dkim=fail/none` |
| `B3` | **DMARC en échec** — la politique du domaine est violée | `dmarc=fail` → **critique** si le domaine est une marque grand public |
| `B4` | **Chaîne Received suspecte** | premier saut depuis un IP résidentiel/hébergeur atypique, ou chaîne trop courte / manifestement forgée |
| `B5` | **Alignement rompu** | domaine signé DKIM ≠ domaine From visible |

⚠️ Ces règles doivent expliquer SPF/DKIM/DMARC **en une phrase sans jargon** dans le panneau. Exemple pour SPF : « Le domaine laposte.fr publie la liste des serveurs autorisés à envoyer en son nom. Ce message vient d'un serveur absent de cette liste. »

### C — Domaines et liens

| ID | Combine | Détection |
|---|---|---|
| `C1` | **Domaine sosie** (`paypa1.com`, `arnazon.fr`, `micros0ft.com`) | distance de Damerau-Levenshtein ≤ 2 avec une marque du catalogue |
| `C2` | **Homoglyphes / IDN** (caractères cyrilliques, punycode `xn--`) | détection de mélange de scripts Unicode + préfixe punycode |
| `C3` | **Marque en sous-domaine ou en chemin** (`paypal.com.securite-verif.xyz`) | parser le domaine enregistrable réel (liste de suffixes publics), pas le sous-domaine |
| `C4` | **Texte du lien ≠ destination réelle** | comparer texte d'ancre ressemblant à une URL vs `href` |
| `C5` | **Lien vers un domaine sans rapport avec l'expéditeur** | comparaison domaine du lien / domaine From |
| `C6` | **Raccourcisseur d'URL** | liste (bit.ly, tinyurl, cutt.ly, is.gd…) |
| `C7` | **Redirection ouverte / chaîne de tracking** | URL contenant une autre URL en paramètre (`?url=`, `?redirect=`, `?r=`) |
| `C8` | **Faux domaine avant `@`** (`https://paypal.com@evil.ru/`) | partie userinfo présente dans l'URL |
| `C9` | **Adresse IP en guise de domaine** | `http://203.0.113.5/login` |
| `C10` | **TLD à risque** | `.zip`, `.mov`, `.top`, `.click`… — poids faible, configurable |
| `C11` | **Lien non chiffré (http://) vers un formulaire** | |
| `C12` | **Lien `data:` ou `javascript:`** | |
| `C13` | **Page d'atterrissage sur un hébergeur gratuit** | Google Forms, Firebase, Netlify, Weebly, passerelles IPFS → collecte d'identifiants |
| `C14` | **QR code dans l'image** (« quishing ») | v2 : décodage canvas via jsQR, puis analyse de l'URL obtenue |
| `C15` | **Liens `mailto:` vers une adresse tierce** | |

### D — Pièces jointes

| ID | Combine | Détection |
|---|---|---|
| `D1` | **Double extension** (`facture.pdf.exe`) | → **critique** |
| `D2` | **Inversion RTLO** (U+202E qui affiche `exe.pdf` au lieu de `pdf.exe`) | présence du caractère → **critique** |
| `D3` | **Exécutable ou script** (`.exe .scr .bat .cmd .js .vbs .ps1 .lnk .hta .msi`) | |
| `D4` | **Office avec macros** (`.docm .xlsm .pptm`, formats hérités) | |
| `D5` | **Pièce jointe HTML** — le kit de phishing est dans le fichier, il contourne l'analyse des liens | |
| `D6` | **Image disque** (`.iso .img .vhd`) — contourne le marquage de provenance Windows | |
| `D7` | **Archive protégée par mot de passe** (mot de passe donné dans le corps) — empêche l'antivirus d'inspecter | |

### E — Ingénierie sociale (analyse lexicale)

| ID | Combine |
|---|---|
| `E1` | **Urgence artificielle** — « sous 24h », « dernier avertissement », « suspension immédiate » |
| `E2` | **Demande d'identifiants** — « confirmez votre mot de passe », « vérifiez votre identité » |
| `E3` | **Changement de coordonnées bancaires / virement urgent** (fraude au virement, facture modifiée) |
| `E4` | **Demande de cartes cadeaux** |
| `E5` | **Demande de code à usage unique / 2FA** |
| `E6` | **Trop beau pour être vrai** — remboursement d'impôts, loterie, héritage, colis en attente |
| `E7` | **Formule générique** (« Cher client ») alors que l'expéditeur prétend vous connaître |
| `E8` | **Demande de confidentialité / d'indisponibilité** — « ne parlez-en à personne », « je suis en réunion, répondez par mail » |
| `E9` | **Menace / chantage** (sextorsion) |
| `E10` | **Qualité de langue anormale** — poids très faible et désactivable : ce critère produit des biais et beaucoup de faux positifs. Ne jamais en faire un signal fort. |

Ces règles fonctionnent avec des lexiques pondérés en `core/knowledge/lexicons/fr.ts` et `en.ts`, pas avec des regex éparpillées. Un seul mot-clé ne déclenche jamais un signal fort : exiger une combinaison (ex. urgence **+** lien externe **+** premier contact).

### F — Évasion des filtres

| ID | Combine | Détection |
|---|---|---|
| `F1` | **Texte invisible** (`font-size:0`, couleur = fond, `opacity:0`, `display:none`) — bourrage de mots pour tromper les filtres anti-spam | analyse des styles inline du HTML |
| `F2` | **Caractères de largeur nulle** insérés dans les mots-clés (`U+200B/200C/200D/FEFF`) | |
| `F3` | **Homoglyphes dans le texte visible** (`Раypal` avec un Р cyrillique) | |
| `F4` | **E-mail tout en image** — aucun texte analysable, image cliquable pleine largeur | ratio texte/image |
| `F5` | **HTML obfusqué / base64** dans la pièce jointe | |
| `F6` | **Pixel espion** (image 1×1) | niveau `info` uniquement, ce n'est pas une fraude en soi |

### G — Contexte relationnel

| ID | Combine |
|---|---|
| `G1` | **Premier contact depuis un domaine inconnu** — signal contextuel faible, mais amplificateur des autres |
| `G2` | **Détournement de fil de discussion** — sujet en « Re: » / « Tr: » sans `In-Reply-To` ni `References` correspondants |
| `G3` | **Marque jamais reçue depuis ce domaine** — vous recevez d'habitude cette marque depuis un autre domaine |
| `G4` | **Infrastructure inhabituelle pour un expéditeur connu** — même adresse, mais SPF/DKIM soudain différents |
| `G5` | **Lien de désinscription incohérent** — `List-Unsubscribe` pointant vers un domaine tiers sans rapport |

---

## 7. Scoring et gestion des faux positifs

**Agrégation :** score = somme pondérée des findings, avec **plafond par catégorie** (dix signaux de liens ne doivent pas peser dix fois). Niveaux : `Aucun signal` (0-14) · `Prudence` (15-39) · `Suspect` (40-69) · `Danger` (70+).

**Règles couperet** (`isCritical`) : `A2`, `A5`, `B3`-avec-marque, `D1`, `D2` forcent le niveau Danger à elles seules.

**Anti-faux-positifs — traite ce sujet comme une fonctionnalité à part entière :**

- Liste d'ESP et routeurs légitimes (Mailchimp, SendGrid, Brevo, Amazon SES, Salesforce…) : chez eux, `Return-Path` et `Message-ID` divergents sont **normaux** → `A4` et `A7` neutralisés.
- Liste de domaines légitimes courants (banques FR, administrations, GAFAM, transporteurs) servant de référence pour `C1`/`C3` **et** d'exclusion.
- **Carnet de contacts appris** : mémorise localement les couples (adresse, display name, domaine d'authentification) déjà vus. Alimente `A5`, `G1`, `G3`, `G4`.
- Bouton **« Ce message est légitime »** dans la bannière → exclusion mémorisée par expéditeur ou par domaine, avec possibilité de la retirer dans les options.
- Suite de tests dédiée : `tests/fixtures/legitimate/` contient de vraies newsletters (banque, GitHub, LinkedIn, e-commerce, administration). **Aucune ne doit dépasser le niveau `Prudence`.** C'est un critère d'acceptation bloquant.

---

## 8. Interface

**Bannière injectée** en haut du message ouvert : niveau, couleur, résumé (« 3 signaux détectés · dont 1 critique »), bouton pour déplier. Discrète et repliée quand aucun signal.

**Panneau de détail** (side panel ou volet dans la page) — pour chaque signal, quatre blocs :
1. **Ce qui a été détecté** — les valeurs réelles, en clair et côte à côte (nom affiché vs adresse réelle, texte du lien vs destination…)
2. **La combine** — explication de la technique, 2-3 phrases, sans jargon
3. **Ce que cherche l'attaquant**
4. **À faire** — action concrète et sûre

Onglet **« Détails techniques »** repliable : en-têtes bruts pertinents, résultats SPF/DKIM/DMARC, tableau de tous les liens avec leur domaine enregistrable réel.

**Glossaire complet** dans la page options : toutes les combines du catalogue §6, consultables hors contexte, avec un exemple illustré par combine. C'est le volet pédagogique autonome de l'extension.

Autres exigences : mode sombre, i18n FR/EN dès le départ (les textes pédagogiques sont dans `core/knowledge`, jamais en dur dans les composants), accessibilité clavier et lecteur d'écran, aucun style qui casse le rendu Gmail.

---

## 9. Découpage en phases

Travaille **une phase à la fois**. À la fin de chaque phase : récapitulatif, état des critères d'acceptation, puis **tu t'arrêtes et tu attends ma validation**.

- **Phase 0 — Spike d'accès** (§4). Livrable : ADR + POC qui log le message brut. *Bloquant.*
- **Phase 1 — Parsing.** `raw -> ParsedEmail`, extraction liens/PJ/auth. Corpus de 15 fixtures `.eml`. Tests unitaires verts. Zéro UI.
- **Phase 2 — Moteur + catégories A, B, C.** Registre de règles, scoring, tests par règle (cas positif + cas négatif). Sortie en console JSON.
- **Phase 3 — UI.** Bannière + panneau de détail avec les quatre blocs. Textes pédagogiques rédigés pour les règles des catégories A, B, C.
- **Phase 4 — Catégories D, E, F, G** + carnet de contacts appris + listes ESP/marques.
- **Phase 5 — Options, glossaire, exclusions, i18n FR/EN.**
- **Phase 6 — Durcissement :** performance (analyse < 150 ms), résilience aux changements du DOM Gmail, campagne anti-faux-positifs sur le corpus légitime, README, packaging.

---

## 10. Méthode de travail attendue

- Commence par **poser tes questions** sur ce qui est ambigu, puis propose ton plan de Phase 0. Ne code pas avant que j'aie validé.
- Pour le moteur de règles : **tests d'abord**, une fixture `.eml` par règle.
- Une règle = un fichier = une fonction pure. Pas de règle qui touche au DOM ou aux API Chrome.
- Commits atomiques, convention Conventional Commits.
- Documente les décisions structurantes en ADR courts dans `docs/adr/`.
- Si une règle du catalogue s'avère techniquement infaisable ou trop bruyante, **dis-le et propose une alternative** plutôt que de livrer une détection approximative.
- Je suis développeur (TypeScript/React au quotidien, pas expert sécurité e-mail) : explique les concepts propres au mail (SPF, DKIM, DMARC, alignement, enveloppe vs en-tête) quand ils entrent en jeu.

**Contraintes légales à vérifier avant publication** (à noter dans le README, pas à traiter maintenant) : politique de confidentialité obligatoire sur le Chrome Web Store, déclaration d'usage des données, et statut des scopes Gmail si l'option B est retenue.

---

## 11. Première tâche

Lis ce document en entier, pose-moi les questions nécessaires, puis propose :
1. Ton analyse comparée des trois options d'accès au message brut, avec ta recommandation argumentée.
2. Le plan précis de la Phase 0.
3. Tout point du catalogue §6 que tu juges irréaliste ou mal calibré.
