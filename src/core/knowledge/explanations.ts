/**
 * Textes pédagogiques — le cœur du produit.
 *
 * Le §1 le dit sans ambiguïté : l'objectif n'est pas de rendre un verdict, c'est d'expliquer. Gmail
 * sait déjà trier le spam. Ce que personne ne fait, c'est montrer *quelle* technique est employée,
 * avec les valeurs réelles du message.
 *
 * Quatre blocs par règle (§8) :
 *   1. ce qui a été détecté — porté par les `evidence` du `Finding`, pas par ce fichier ;
 *   2. la combine — la technique, deux ou trois phrases, sans jargon ;
 *   3. ce que cherche l'attaquant ;
 *   4. à faire — une action concrète et sûre.
 *
 * Les textes vivent ici et jamais dans les composants (§8) : c'est ce qui rendra l'internationalisation
 * de la phase 5 possible sans toucher à l'interface, et le glossaire consultable hors contexte.
 *
 * Deux règles d'écriture, tirées des principes du §2 :
 * — on décrit une technique, jamais la personne : pas de « vous avez failli vous faire avoir » ;
 * — on ne promet rien : aucune formulation ne doit laisser entendre qu'un message est sûr.
 */

export type Explanation = {
  /** Titre affiché, à la première personne du message : ce que la victime voit. */
  title: string;
  /** La combine. Deux ou trois phrases, sans jargon. */
  technique: string;
  /** Ce que l'attaquant cherche à obtenir. */
  goal: string;
  /** Une action concrète et sûre. */
  advice: string;
};

export const EXPLANATIONS: Readonly<Record<string, Explanation>> = {
  // ── A — usurpation de l'expéditeur ────────────────────────────────────────────────────────
  A1: {
    title: 'Le nom affiché cite une marque qui n’est pas celle du domaine',
    technique:
      'Le nom affiché dans le champ « De » est du texte libre : l’expéditeur y écrit ce qu’il veut, ' +
      'et personne ne le vérifie. La plupart des messageries n’affichent que ce nom et masquent ' +
      'l’adresse réelle, surtout sur téléphone.',
    goal:
      'Obtenir en une seconde la confiance que vous accordez à cette marque, avant que vous ne ' +
      'regardiez l’adresse.',
    advice:
      'Affichez l’adresse complète de l’expéditeur. Pour toute action, passez par le site officiel ' +
      'tapé à la main, jamais par ce message.',
  },
  A2: {
    title: 'Le nom affiché est une adresse e-mail — différente de la vraie',
    technique:
      'L’attaquant a écrit une adresse e-mail à l’endroit prévu pour un nom. Votre messagerie ' +
      'affiche donc une adresse rassurante, alors que le message vient d’ailleurs. C’est une ' +
      'chaîne de caractères décorative, rien de plus.',
    goal:
      'Vous faire lire une adresse légitime là où vous croyez vérifier l’expéditeur — et neutraliser ' +
      'précisément le réflexe de vérification.',
    advice:
      'Ne répondez pas et ne cliquez sur rien. Aucun expéditeur légitime n’écrit une adresse dans ' +
      'le champ réservé à son nom.',
  },
  A3: {
    title: 'Votre réponse partira à une autre adresse que l’expéditeur',
    technique:
      'Le message porte une adresse en « Répondre à » différente de celle affichée en « De ». ' +
      'Vous croyez répondre à l’organisme, votre réponse arrive chez quelqu’un d’autre.',
    goal:
      'Engager une conversation en tête-à-tête pour vous soutirer des informations, un document ou ' +
      'un paiement, hors de toute surveillance.',
    advice:
      'Ne répondez pas à ce message. Contactez l’organisme via son site officiel tapé à la main, ' +
      'ou une adresse que vous connaissez déjà.',
  },
  A4: {
    title: 'L’adresse technique d’envoi diffère de l’adresse affichée',
    technique:
      'Un message a deux expéditeurs : celui que vous lisez, et celui de l’enveloppe technique, où ' +
      'reviennent les erreurs de distribution. Ils diffèrent ici. C’est le fonctionnement normal de ' +
      'la plupart des services d’envoi en nombre — ce n’est donc pas un signal suspect en soi.',
    goal:
      'Rien à lui seul. Cette divergence n’a de valeur qu’associée à d’autres signaux, où elle ' +
      'confirme que le message n’a pas été émis par l’infrastructure qu’il annonce.',
    advice:
      'Aucune action particulière. Ce détail est affiché pour la transparence, pas comme une alerte.',
  },
  A5: {
    title: 'Quelqu’un se fait passer pour une personne que vous connaissez',
    technique:
      'Le nom affiché est celui d’un contact avec qui vous échangez régulièrement, mais l’adresse ' +
      'est nouvelle. Rien n’est falsifié techniquement : l’attaquant écrit depuis un compte qui lui ' +
      'appartient, et les vérifications d’authentification passent toutes.',
    goal:
      'Obtenir un virement, un changement de coordonnées bancaires, un document confidentiel ou des ' +
      'identifiants, en s’appuyant sur une relation de confiance existante.',
    advice:
      'Vérifiez par un autre canal — un appel au numéro que vous avez déjà, jamais celui indiqué ' +
      'dans le message. Ne répondez pas avant cette vérification.',
  },
  A6: {
    title: 'Ce message prétend venir de votre propre domaine, mais arrive de l’extérieur',
    technique:
      'L’adresse annoncée appartient à votre organisation, or les vérifications d’authentification ' +
      'de votre domaine échouent. Un message réellement interne les passe : l’attaquant n’a pas les ' +
      'clés de votre domaine.',
    goal:
      'Exploiter la confiance immédiate que vous accordez à votre propre organisation — service ' +
      'informatique, direction, comptabilité.',
    advice:
      'Ne répondez pas et ne suivez aucune instruction. Signalez le message à votre service ' +
      'informatique par un canal interne.',
  },
  A7: {
    title: 'L’identifiant technique du message vient d’un autre domaine',
    technique:
      'Chaque message reçoit un identifiant unique, généré par le serveur qui l’émet. Ici, il ne ' +
      'porte pas le domaine de l’expéditeur. C’est courant et légitime chez les prestataires d’envoi.',
    goal:
      'Rien à lui seul. Ce détail ne devient utile qu’en combinaison avec d’autres signaux.',
    advice: 'Aucune action particulière. Information technique, affichée pour la transparence.',
  },

  // ── B — authentification technique ────────────────────────────────────────────────────────
  B1: {
    title: 'Le serveur émetteur n’est pas autorisé par le domaine',
    technique:
      'Un domaine publie la liste des serveurs autorisés à envoyer du courrier en son nom — c’est ce ' +
      'qu’on appelle SPF. Ce message vient d’un serveur absent de cette liste. Cela arrive aussi ' +
      'quand un message légitime est réexpédié par une liste de diffusion.',
    goal:
      'Envoyer en se faisant passer pour un domaine dont l’attaquant ne contrôle pas ' +
      'l’infrastructure.',
    advice:
      'Ne considérez pas ce seul point comme une preuve. Regardez-le avec les autres signaux, en ' +
      'particulier le résultat DMARC.',
  },
  B2: {
    title: 'La signature du domaine est absente ou invalide',
    technique:
      'Un domaine signe ses messages avec une clé que lui seul possède, et le serveur qui reçoit ' +
      'vérifie cette signature — c’est DKIM. Ici elle manque ou ne correspond pas : le message n’a ' +
      'pas été émis par l’infrastructure du domaine, ou il a été modifié en route.',
    goal: 'Émettre au nom d’un domaine sans en posséder les clés.',
    advice:
      'Comme pour SPF, ce point seul ne conclut rien : de nombreux domaines ne signent toujours pas ' +
      'leur courrier.',
  },
  B3: {
    title: 'Le message viole la politique publiée par le domaine',
    technique:
      'DMARC est le verdict qui compte : il combine les deux vérifications précédentes et exige en ' +
      'plus que le domaine validé soit celui que vous voyez. Un échec signifie que le domaine ' +
      'affiché a publié des règles que ce message ne respecte pas.',
    goal:
      'Usurper un domaine reconnaissable en espérant que votre messagerie livre quand même le ' +
      'message.',
    advice:
      'Traitez ce message comme non authentifié. Si vous attendiez quelque chose de cet organisme, ' +
      'connectez-vous à votre espace client en tapant l’adresse vous-même.',
  },
  B4: {
    title: 'Le chemin parcouru par le message ne ressemble pas à un envoi professionnel',
    technique:
      'Chaque serveur traversé ajoute une trace au message. Ici, la chaîne présente des anomalies : ' +
      'une machine annoncée sans nom de domaine, une connexion de type résidentiel, ou des ' +
      'horodatages incohérents. Un envoi professionnel part d’une infrastructure identifiée.',
    goal:
      'Envoyer depuis une machine ordinaire, souvent compromise, sans laisser de trace exploitable.',
    advice:
      'Signal faible et technique. Considérez-le avec les autres, jamais isolément.',
  },
  B5: {
    title: 'La signature est valide, mais au nom de quelqu’un d’autre',
    technique:
      'C’est le point le moins intuitif du courrier électronique : une signature valide ne prouve ' +
      'pas l’identité de l’expéditeur affiché. Elle prouve seulement que *quelqu’un* a signé. Ici, ' +
      'le domaine signataire n’est pas celui que vous lisez dans le champ « De ».',
    goal:
      'Profiter du fait qu’une signature valide s’affiche souvent comme un gage de confiance, sans ' +
      'que personne ne vérifie au nom de qui elle a été apposée.',
    advice:
      'Vérifiez à qui appartient réellement le domaine signataire, visible dans les détails ' +
      'techniques. Ne vous fiez pas à la seule mention « signé ».',
  },

  // ── C — domaines et liens ─────────────────────────────────────────────────────────────────
  C1: {
    title: 'Un lien mène vers un domaine qui imite celui d’une marque',
    technique:
      'Le domaine ressemble à celui d’une marque connue — une lettre changée, un chiffre à la place ' +
      'd’une lettre, ou le nom de la marque noyé dans un domaine plus long. L’œil lit ce qu’il ' +
      's’attend à lire et ne s’arrête pas sur la différence.',
    goal:
      'Vous amener sur une copie du site officiel pour y récupérer vos identifiants ou vos ' +
      'coordonnées bancaires.',
    advice:
      'N’ouvrez pas ce lien. Rendez-vous sur le site en tapant son adresse, ou par un favori que ' +
      'vous avez enregistré vous-même.',
  },
  C3: {
    title: 'Le nom d’une marque sert de décor devant le vrai domaine',
    technique:
      'Dans une adresse web, le domaine réellement contacté se lit **à la fin**, juste avant le ' +
      'premier « / ». Tout ce qui précède peut être choisi librement par le propriétaire du domaine. ' +
      'Le nom de la marque est bien là, mais du mauvais côté.',
    goal:
      'Exploiter votre habitude de lire de gauche à droite et de vous arrêter dès que vous ' +
      'reconnaissez un nom familier.',
    advice:
      'Prenez l’habitude de lire une adresse web de droite à gauche, en partant du premier « / ». ' +
      'Ici, n’ouvrez pas le lien.',
  },
  C4: {
    title: 'Le texte du lien annonce une adresse, le lien mène ailleurs',
    technique:
      'Le texte affiché et la destination réelle d’un lien sont deux choses indépendantes. On peut ' +
      'écrire n’importe quelle adresse comme libellé tout en pointant vers un autre site. Le survol ' +
      'permet de le voir, mais il est impraticable sur téléphone.',
    goal:
      'Vous faire cliquer en toute confiance, puisque l’adresse que vous lisez est celle que vous ' +
      'attendiez.',
    advice:
      'N’ouvrez pas ce lien. Sur ordinateur, prenez l’habitude de survoler un lien et de lire ' +
      'l’adresse affichée en bas du navigateur avant de cliquer.',
  },
  C5: {
    title: 'Un lien mène vers un domaine sans rapport avec l’expéditeur',
    technique:
      'La destination n’appartient ni au domaine de l’expéditeur ni à un prestataire d’envoi connu. ' +
      'Ce n’est pas anormal en soi — un message peut légitimement renvoyer ailleurs — mais cela ' +
      'mérite un regard quand le message vous demande quelque chose.',
    goal:
      'Vous sortir du périmètre de l’organisme annoncé, vers un site que l’attaquant contrôle.',
    advice:
      'Vérifiez à qui appartient le domaine de destination avant d’ouvrir. En cas de doute, passez ' +
      'par le site officiel.',
  },
  C6: {
    title: 'Le lien passe par un raccourcisseur d’adresse',
    technique:
      'Un raccourcisseur remplace l’adresse réelle par un code court. La destination devient ' +
      'invisible avant le clic : le seul contrôle dont vous disposiez vous est retiré. Le service ' +
      'lui-même est légitime et couramment utilisé.',
    goal: 'Masquer une destination qui éveillerait vos soupçons si vous pouviez la lire.',
    advice:
      'Demandez l’adresse complète à l’expéditeur, ou passez par le site officiel de l’organisme ' +
      'concerné.',
  },
  C7: {
    title: 'Cette adresse en contient une autre',
    technique:
      'L’adresse visible sert d’intermédiaire : la destination réelle est encodée dans ses ' +
      'paramètres. C’est le fonctionnement normal du suivi de clics des newsletters — et aussi le ' +
      'moyen d’emprunter la réputation d’un domaine de confiance pour vous envoyer ailleurs.',
    goal:
      'Faire apparaître un domaine rassurant au début de l’adresse, alors que la destination réelle ' +
      'est cachée plus loin.',
    advice:
      'Lisez la destination encodée, affichée ci-dessus. C’est elle qui compte, pas le début de ' +
      'l’adresse.',
  },
  C8: {
    title: 'Un faux domaine est placé avant l’arobase de l’adresse web',
    technique:
      'Dans une adresse web, tout ce qui précède un « @ » est un identifiant d’utilisateur, hérité ' +
      'd’un usage ancien. Le serveur réellement contacté est ce qui suit. Le domaine légitime est ' +
      'donc bien présent, mais il ne désigne rien.',
    goal:
      'Placer un nom de confiance exactement là où votre œil le cherche, tout en vous envoyant ' +
      'ailleurs.',
    advice:
      'N’ouvrez pas ce lien. Aucun site sérieux n’utilise cette forme d’adresse aujourd’hui.',
  },
  C9: {
    title: 'Le lien mène vers une adresse IP, sans nom de domaine',
    technique:
      'La destination est désignée par une suite de chiffres au lieu d’un nom. Aucune organisation ' +
      'ne fait consulter ses services de cette façon : elle possède un nom de domaine, c’est même ' +
      'la première chose qu’elle enregistre.',
    goal:
      'Héberger une page de collecte sur un serveur monté à la hâte, souvent compromis, sans laisser ' +
      'de domaine à signaler ni de propriétaire à identifier.',
    advice:
      'N’ouvrez pas ce lien. Si le message concerne un service que vous utilisez, connectez-vous ' +
      'en tapant son adresse habituelle dans le navigateur.',
  },
  C11: {
    title: 'Un lien non chiffré mène vers une page de connexion',
    technique:
      'L’adresse commence par « http:// » et non « https:// ». Sans chiffrement, tout ce que vous ' +
      'saisissez circule en clair et reste lisible par les intermédiaires du réseau. Plus aucun ' +
      'service ne propose d’authentification de cette façon.',
    goal: 'Récupérer vos identifiants, éventuellement même sans avoir à copier le site officiel.',
    advice: 'Ne saisissez jamais d’identifiants sur une page dont l’adresse commence par « http:// ».',
  },
  C12: {
    title: 'Le lien contient la page au lieu de mener à un site',
    technique:
      'Un lien « data: » ne va nulle part : la page est écrite dans l’adresse elle-même et s’ouvre ' +
      'directement dans votre navigateur. Aucun domaine n’apparaît, donc il n’y a rien à vérifier, ' +
      'rien à signaler et rien à bloquer. Un lien « javascript: » exécute du code.',
    goal:
      'Afficher un faux formulaire de connexion sans avoir besoin d’héberger quoi que ce soit, et ' +
      'en échappant à tous les contrôles fondés sur le nom de domaine.',
    advice:
      'N’ouvrez pas ce lien. Aucun message légitime n’a besoin de ce procédé.',
  },
  C13: {
    title: 'La page de destination est hébergée gratuitement chez un tiers',
    technique:
      'Le lien mène vers une plateforme où n’importe qui publie une page en quelques minutes, sous ' +
      'un domaine appartenant à un grand acteur. Le certificat de sécurité est valide, ce qui ' +
      'supprime le dernier repère visuel dont vous disposiez.',
    goal:
      'Héberger un formulaire de collecte d’identifiants sous un nom de domaine qui inspire ' +
      'confiance et résiste au signalement.',
    advice:
      'Une entreprise qui vous demande de vous connecter le fait sur son propre site. N’ouvrez pas ' +
      'ce lien.',
  },
  C15: {
    title: 'Le message propose d’écrire à une adresse extérieure',
    technique:
      'Un lien de contact placé dans le corps du message pointe vers une adresse qui n’appartient ' +
      'pas au domaine de l’expéditeur. Rien n’apparaît dans les en-têtes : techniquement, le message ' +
      'est irréprochable.',
    goal:
      'Capter précisément les personnes prudentes — celles qui refusent de cliquer sur un lien et ' +
      'choisissent d’écrire, croyant prendre la voie la plus sûre.',
    advice:
      'N’écrivez pas à cette adresse. Utilisez un contact que vous connaissez déjà, ou celui du site ' +
      'officiel.',
  },
};

export function explanationFor(ruleId: string): Explanation | null {
  return EXPLANATIONS[ruleId] ?? null;
}
