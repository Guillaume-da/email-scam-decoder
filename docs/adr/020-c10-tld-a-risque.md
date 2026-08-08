# ADR 020 — `C10`, l'extension du domaine comme indice

**Statut :** accepté · **Date :** 2026-08-08 · **Phase :** après ADR 019 · **Ferme un point ouvert de l'ADR 011**

## Contexte

L'ADR 003 avait renvoyé `C10` au statut `planned` faute de source fiable sur **l'âge** des domaines.
C'était le bon arbitrage : un domaine enregistré la veille est le signal le plus net qui soit, et il
demande une requête WHOIS que le principe 1 interdit.

L'ADR 011 a rouvert la question par l'autre bout. La campagne de courrier réel a buté sur un couple
que rien ne séparait :

> `malicious/e-social/e6-too-good.eml` est authentifié sur son propre domaine jetable et ne pointe
> que vers lui-même : ses seuls signaux sont lexicaux — exactement ceux de
> `legitimate/assurance-remboursement.eml`. […] **aucune règle implémentée ne les sépare.** Ce qui
> les distingue est l'âge et le TLD du domaine — `C10`, encore au statut `planned`.

L'âge reste hors de portée. **L'extension, elle, se lit dans le message.** `avis-fiscal-2291.top`
contre `assurances-vallon.fr` : la différence tient en trois caractères, et elle ne coûte aucune
requête.

## Décision

`C10` est implémentée sur l'extension seule. Poids **10**, sévérité **informative**, jamais
couperet. Un signal par hôte : le domaine de l'expéditeur et celui des liens sont le même dans la
plupart des cas visés, et compter les deux facturerait deux fois le fait d'avoir acheté un nom à bas
prix.

### La liste est construite à l'envers du réflexe

Non pas « quelles extensions sont les plus abusées », mais **« quelles extensions n'apparaissent
jamais dans le courrier légitime de quelqu'un »**. Les deux questions n'ont pas la même réponse, et
c'est le principe 5 qui tranche : un faux positif coûte plus cher qu'un faux négatif.

Sont donc **délibérément exclues**, malgré des taux d'abus élevés : `.xyz`, `.online`, `.site`,
`.shop`, `.store`, `.info`, `.biz`, `.live`, `.link`. Elles portent aussi de vraies entreprises. Une
fixture légitime — `legitimate/artisan-tld-bon-marche.eml`, un menuisier sur `.xyz` — verrouille
cette exclusion : si `.xyz` entrait un jour dans la liste, elle tomberait. C'est le but.

Trois familles retenues, pour trois raisons distinctes (`src/core/knowledge/risky-tlds.ts`) :
homographes d'extensions de fichiers (`.zip`, `.mov`), anciennes extensions gratuites de Freenom
(`.tk`, `.ml`, `.ga`, `.cf`, `.gq`), et extensions à très bas prix en tête des relevés d'abus
(`.top`, `.icu`, `.cfd`…).

## Ce que la mesure donne

Sur le corpus complet, avant ajout des deux fixtures dédiées : **43 fixtures malveillantes touchées,
zéro légitime**. Score légitime maximum inchangé, **30** pour un plafond à 39.

**Le corpus flatte cette règle, et il faut le dire.** `.top` apparaît dans 40 des fixtures
malveillantes : c'est l'extension que l'auteur du corpus employait par défaut pour fabriquer un
domaine d'escroc. La règle a donc l'air d'un excellent discriminant parce qu'elle relit une
convention d'écriture, pas parce qu'elle a été éprouvée sur de vrais messages. Son vrai pouvoir de
séparation reste **non mesuré**.

## La limite, énoncée plutôt que corrigée

Le couple de l'ADR 011 : `e6-too-good` passe de **25 à 35**, `assurance-remboursement` reste à
**25**. La règle les sépare bien de dix points — mais le seuil de `suspect` est à 40, et la fixture
malveillante **reste à `prudence`**.

Porter le poids à 15 fermerait l'écart. C'est refusé. Le corpus ne contient **aucun message légitime
sur une extension de la liste** : il ne peut donc pas mesurer ce que ce poids coûterait. Calibrer un
poids sur un corpus aveugle au coût, c'est exactement ce que l'ADR 011 décrivait comme « acheter un
test vert au prix d'un faux positif ». Le poids restera à 10 tant que du courrier réel n'aura pas
dit ce que vaut ce signal.

L'écart de l'ADR 011 est donc **réduit, pas fermé**, et la fixture continue d'attendre `prudence`.

## Conséquences

- Le catalogue passe à **57 règles actives**. Il reste `C14` en projet et `E10` écartée : le
  glossaire annonce toujours 59 entrées.
- Deux fixtures : `malicious/c-links/c10-risky-tld.eml` — un message par ailleurs irréprochable,
  authentifié, cohérent, sans marque usurpée, dont le seul défaut structurel est l'extension — et
  son contre-exemple légitime. Le corpus passe à 96 messages, dont 30 légitimes.
- La liste est écrite à la main et **datée**. Elle ne se met pas à jour toute seule : une liste
  tirée d'un service distant supposerait une requête au runtime.

## Ce qui falsifierait cette décision

Un message légitime réel, reçu par un utilisateur, portant une extension de la liste. La règle est
faite pour être démentie par ce cas-là — c'est pourquoi son poids est faible et sa fiche dit en
toutes lettres que ce n'est pas une preuve.
