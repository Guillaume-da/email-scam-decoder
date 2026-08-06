# ADR 004 — Choix du parseur et lieu du parsing

**Statut :** accepté · **Date :** 2026-08-06 · **Phase :** 1

## Contexte

Le §3 impose « postal-mime (ou équivalent, **à valider**) ». Deux questions distinctes se cachent
derrière : quelle bibliothèque, et où elle s'exécute.

La contrainte discriminante ne vient pas du parsing MIME, que toutes les bibliothèques savent faire.
Elle vient du §H.3 : **décoder → analyser → normaliser**, dans cet ordre. Un parseur qui rend un
sujet proprement décodé et rien d'autre a déjà effacé la preuve que `H3`, `H4` et `H5` cherchent.
Il faut accéder aux deux versions : la valeur brute telle qu'elle est arrivée, et la valeur décodée.

## Validation sur pièces

Mesuré sur le corpus, pas lu dans la documentation.

| Vérification | Résultat |
|---|---|
| `headerLines` rend la ligne **brute, non décodée, pliage compris** | ✅ `"Received: by 2002:… with SMTP id\n        dz12csp…"` |
| Un `U+202E` encodé en RFC 2047 survit au décodage du nom de pièce jointe | ✅ `name="=?UTF-8?B?…?="` → `Rapport_annuel_‮fdp.exe` |
| Les caractères invisibles survivent dans le sujet et le corps | ✅ `U+200B` et `U+00AD` préservés |
| `iso-8859-1` correctement décodé | ✅ `0xE9` → `é`, `0xA9` → `©` |
| `Reply-To`, `Return-Path`, `Delivered-To` exposés | ✅ |
| En-têtes répétés accessibles individuellement | ✅ tableau `headers`, pas un dictionnaire |

Le dernier point compte plus qu'il n'y paraît : un message ESP porte plusieurs `DKIM-Signature` et
plusieurs `Received`. Une API qui aplatit les en-têtes en `Record<string, string>` rendrait `B5`
infaisable — voir ADR 003, constat sur le premier message réel.

## Décision 1 — `postal-mime`

Adopté. Il satisfait la contrainte de préservation du brut, gère les jeux de caractères hérités, et
expose les en-têtes répétés.

Ce qu'il **ne** fait pas et qui reste à notre charge : extraction des liens et de leur texte
d'ancre, extraction des images, lecture de `Authentication-Results`, découpage de la chaîne
`Received`, domaine enregistrable. Tout cela vit dans `src/core/parsing/`.

## Décision 2 — le parsing s'exécute dans le service worker, pas dans le content script

`postal-mime` pèse 293 ko décompressés. Le §Stack de `CLAUDE.md` interdit une dépendance lourde côté
injection.

Découpage retenu :

| Contexte | Rôle | Dépendances |
|---|---|---|
| content script | récupère le brut (`view=om` exige le same-origin), injecte l'interface | aucune lourde |
| service worker | parse, applique les règles, agrège le score | `postal-mime`, `zod`, moteur |

Le content script envoie le brut, reçoit un `RiskAssessment`. Il ne parse rien et n'embarque aucune
règle.

Cela rejoint l'architecture du §5, où le service worker porte « orchestration, storage ». Le coût
est un passage de message par analyse — un clone structuré de quelques dizaines de kilo-octets,
négligeable devant les ~250 ms de réseau mesurés en phase 0.

## Décision 3 — Zod à la frontière seulement

`ParsedEmail` est validé par Zod à la sortie du parseur, là où des données non maîtrisées entrent
dans le moteur. Les règles, en aval, travaillent sur un type déjà garanti et ne revalident rien :
elles doivent rester des fonctions pures et rapides.

## Reporté en phase 2

Le **domaine enregistrable** — `paypal.com.securite-verif.xyz` → `securite-verif.xyz` — demande la
liste des suffixes publics. Comme `confusables.txt` au §H.6, elle sera générée au build et
committée, jamais récupérée au runtime. `C3`, `C5` et `H2` en dépendent, aucune règle n'existe
encore. La phase 1 s'en tient au nom d'hôte complet.
