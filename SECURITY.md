# Politique de sécurité

*English summary at the bottom.*

Cette extension affiche, dans sa propre interface, du contenu écrit par un attaquant : nom affiché,
sujet, texte de lien, nom de pièce jointe. C'est la surface à laquelle il faut penser en premier, et
c'est celle qui nous intéresse le plus.

## Signaler une vulnérabilité

Par le **signalement privé de vulnérabilité de GitHub** : onglet *Security* du dépôt →
*Report a vulnerability*. Le rapport reste privé jusqu'à ce qu'un correctif existe.

N'ouvrez pas d'issue publique pour une vulnérabilité. Pour tout le reste — y compris les défauts de
détection, voir plus bas — l'issue publique est au contraire le bon endroit.

## Versions prises en charge

La dernière version publiée sur le Chrome Web Store, uniquement. Il n'y a pas de rétroportage sur
les versions antérieures.

## Ce qui est une vulnérabilité

- **Injection dans l'interface.** XSS ou injection DOM à partir du contenu d'un message, dans le
  volet, la pastille ou la page d'options.
- **Toute sortie de données.** Un chemin par lequel un contenu de message quitte le navigateur
  contredit l'invariant central du projet, et nous intéresse même s'il est difficile à déclencher.
- **Fuite par le monde page.** Le content script `world: 'MAIN'`
  (`src/entrypoints/main-world.content/`) ne lit que le jeton de session de Gmail. Tout moyen de lui
  faire lire ou divulguer autre chose compte.
- **Déni de service par le message.** ReDoS, pollution de prototype ou épuisement mémoire dans
  l'analyse MIME (`src/core/parsing/`) ou dans les règles lexicales.
- **Corruption du stockage.** Un message forgé qui parvient à lire, altérer ou empoisonner les
  préférences, les exclusions ou le carnet de contacts (`src/adapters/storage/`).

## Ce qui n'en est pas

**Un message frauduleux que l'extension ne détecte pas est un défaut de détection, pas une
vulnérabilité.** C'est le point le plus important de cette page. L'outil ne connaît que les
techniques qu'on lui a apprises, il ne prétend pas à l'exhaustivité, et il refuse explicitement
d'affirmer qu'un message est sûr. Ouvrez une issue publique, idéalement avec une fixture `.eml`
anonymisée — voir [`tests/fixtures/README.md`](tests/fixtures/README.md) pour la méthode
d'anonymisation. Ces signalements sont précieux et ils alimentent directement le corpus.

Même chose pour un **faux positif** : c'est une issue, et c'est ce qui a fait tomber cinq règles
pendant la phase de durcissement.

**Il n'y a pas de serveur.** Pas de backend, pas de compte, pas d'API, pas de mesure d'audience.
Aucune infrastructure n'existe contre laquelle signaler quoi que ce soit. Les rapports portant sur
un serveur, un sous-domaine ou une configuration DNS ne concernent pas ce projet.

## Ce à quoi vous pouvez vous attendre

Le projet est maintenu par une seule personne, sur son temps libre.

- Accusé de réception sous **7 jours**.
- Divulgation coordonnée : nous corrigeons, publions, puis créditons — sauf si vous préférez rester
  anonyme.
- **Pas de prime.** Aucun budget, et le dire est plus honnête que de laisser espérer.

## Recherche de bonne foi

Testez sur **votre propre boîte**. Ne testez pas contre le courrier d'autrui, et n'envoyez pas de
messages de test à des tiers. L'extension étant entièrement locale, tout ce dont vous avez besoin
tient sur votre machine : chargez-la non empaquetée et déposez vos propres messages.

---

## English

This extension renders attacker-controlled content — display names, subjects, link text, attachment
filenames — inside its own UI. That is the surface we care about most.

**Reporting:** use GitHub's private vulnerability reporting (*Security* tab → *Report a
vulnerability*). Do not open a public issue for a vulnerability.

**In scope:** XSS or DOM injection from message content; any path by which message content leaves
the browser; leakage through the `world: 'MAIN'` content script; ReDoS, prototype pollution or
memory exhaustion in the MIME parser or lexical rules; corruption of stored preferences, exclusions
or the contact book by a crafted message.

**Out of scope — and this matters:** a scam the extension fails to detect is a **detection gap, not
a vulnerability**. Open a public issue with an anonymised `.eml` fixture instead; those reports feed
the corpus directly. Same for false positives. There is no server, no account and no telemetry, so
there is no infrastructure to report against.

**Expectations:** solo maintainer; acknowledgement within 7 days; coordinated disclosure; credit
unless you prefer otherwise; **no bug bounty**. Test against your own mailbox only.
