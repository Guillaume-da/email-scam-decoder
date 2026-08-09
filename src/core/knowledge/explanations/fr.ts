import type { Explanation } from './types';

/**
 * Textes pédagogiques — français.
 *
 * Le §1 le dit sans ambiguïté : l'objectif n'est pas de rendre un verdict, c'est d'expliquer. Gmail
 * sait déjà trier le spam. Ce que personne ne fait, c'est montrer *quelle* technique est employée,
 * avec les valeurs réelles du message.
 *
 * Deux règles d'écriture, tirées des principes du §2 :
 * — on décrit une technique, jamais la personne : pas de « vous avez failli vous faire avoir » ;
 * — on ne promet rien : aucune formulation ne doit laisser entendre qu'un message est sûr.
 *
 * Le pendant anglais vit dans `en.ts` et doit couvrir exactement les mêmes identifiants — un test
 * le vérifie.
 */

export const FR: Readonly<Record<string, Explanation>> = {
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
      'pas l’identité de l’expéditeur affiché. Elle prouve seulement que quelqu’un a signé, pas ' +
      'qui. Ici, le domaine signataire n’est pas celui que vous lisez dans le champ « De ».',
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
      'Dans une adresse web, le domaine réellement contacté se lit à la fin, juste avant le ' +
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
  C10: {
    title: 'Le domaine est déposé sous une extension à bas coût',
    technique:
      'L’adresse du site se termine par une extension vendue quelques centimes, ou distribuée ' +
      'gratuitement. Elle rend un nom de domaine consommable : on en enregistre des centaines, on ' +
      'les brûle au premier signalement, on recommence le lendemain.',
    goal:
      'Disposer d’un domaine crédible, authentifié et pourvu d’un certificat valide, pour un coût ' +
      'assez faible pour qu’il soit jetable.',
    advice:
      'Ce n’est pas une preuve : des gens honnêtes paient leur nom deux euros. Regardez-le à côté ' +
      'des autres signaux, et vérifiez que l’organisation utilise bien ce domaine — sur une facture ' +
      'ancienne, ou en tapant son adresse habituelle vous-même.',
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

  // ── D — pièces jointes ────────────────────────────────────────────────────────────────────
  D1: {
    title: 'Le fichier joint porte deux extensions',
    technique:
      'Windows masque par défaut les extensions connues : `facture.pdf.exe` s’affiche donc ' +
      '`facture.pdf`. Vous croyez ouvrir un document, vous lancez un programme. Le réglage qui rend ' +
      'la combine possible est actif sur la plupart des machines depuis des décennies.',
    goal:
      'Faire exécuter un programme — rançongiciel, voleur de mots de passe — en le déguisant en ' +
      'pièce jointe ordinaire.',
    advice:
      'N’ouvrez pas ce fichier et supprimez-le. Si vous attendiez un document de cet expéditeur, ' +
      'demandez-le lui par un autre canal.',
  },
  D3: {
    title: 'La pièce jointe est un programme, pas un document',
    technique:
      'Un fichier `.exe`, `.js`, `.vbs` ou `.lnk` ne s’ouvre pas : il s’exécute, avec vos droits et ' +
      'sans autre confirmation qu’un double-clic. Aucune facture, aucun devis, aucun relevé n’a ' +
      'jamais eu besoin de cette forme.',
    goal: 'Prendre pied sur votre machine à partir d’un simple double-clic.',
    advice:
      'N’ouvrez pas ce fichier. Un document légitime arrive en PDF ou en format bureautique, jamais ' +
      'en programme.',
  },
  D4: {
    title: 'Le document joint peut contenir des macros',
    technique:
      'Une macro est un programme logé à l’intérieur du document, exécuté à l’ouverture si vous ' +
      'l’autorisez. Les formats en « m » — `.docm`, `.xlsm` — le déclarent ; les formats anciens — ' +
      '`.doc`, `.xls` — le permettent sans le dire.',
    goal:
      'Obtenir un clic sur « Activer le contenu », qui suffit à lancer le programme contenu dans le ' +
      'document.',
    advice:
      'N’activez pas les macros. Si le document vient d’un correspondant habituel, vérifiez auprès ' +
      'de lui avant, par téléphone ou en personne.',
  },
  D5: {
    title: 'La pièce jointe est une page web',
    technique:
      'La fausse page de connexion est dans le fichier lui-même. Aucun lien n’apparaît dans le ' +
      'message, donc rien à vérifier : la page s’ouvre depuis votre disque, avec une adresse ' +
      'locale qui ne ressemble à aucun domaine suspect.',
    goal:
      'Afficher un formulaire de collecte d’identifiants en échappant à tous les contrôles fondés ' +
      'sur les liens et les noms de domaine.',
    advice:
      'N’ouvrez pas cette pièce jointe. Aucun service légitime ne vous envoie sa page de connexion ' +
      'en fichier joint.',
  },
  D6: {
    title: 'La pièce jointe est une image disque',
    technique:
      'Windows marque tout fichier venu d’internet, et c’est cette marque qui déclenche ' +
      'l’avertissement à l’ouverture. Les fichiers extraits d’un `.iso` monté ne la portent pas : ' +
      'le système les traite comme s’ils venaient de votre disque.',
    goal: 'Supprimer l’avertissement de sécurité qui vous aurait alerté.',
    advice:
      'Ne montez pas cette image et supprimez-la. Un envoi légitime à un particulier n’utilise pas ' +
      'ce format.',
  },
  D7: {
    title: 'L’archive est chiffrée et son mot de passe est dans le message',
    technique:
      'Une archive protégée par mot de passe ne peut pas être inspectée par un antivirus. Donner ' +
      'le mot de passe juste à côté annule tout bénéfice pour la confidentialité : la protection ne ' +
      'vise pas un tiers qui intercepterait le message, elle vise l’analyse automatique.',
    goal: 'Faire passer un fichier malveillant à travers les filtres de votre messagerie.',
    advice:
      'N’ouvrez pas cette archive. C’est la contradiction — chiffré, mais avec la clé jointe — qui ' +
      'signale l’intention.',
  },

  // ── E — ingénierie sociale ────────────────────────────────────────────────────────────────
  E1: {
    title: 'Le message crée un sentiment d’urgence',
    technique:
      'Délai court, menace de suspension, « dernier avertissement ». L’objectif n’est pas de vous ' +
      'informer mais de supprimer le temps de la réflexion : une personne pressée ne vérifie pas ' +
      'l’adresse de l’expéditeur.',
    goal: 'Obtenir une action immédiate, avant toute vérification.',
    advice:
      'Prenez le temps. Une échéance réelle survit à vingt-quatre heures de vérification ; une ' +
      'échéance inventée, non.',
  },
  E2: {
    title: 'Le message demande vos identifiants',
    technique:
      'Aucun organisme sérieux ne demande un mot de passe par courrier — la plupart le rappellent ' +
      'eux-mêmes dans leurs communications. La demande est donc, à elle seule, l’anomalie.',
    goal: 'Récupérer vos identifiants pour accéder à votre compte.',
    advice:
      'Ne saisissez rien. Connectez-vous à votre espace en tapant l’adresse habituelle dans le ' +
      'navigateur, et voyez si le message s’y trouve.',
  },
  E3: {
    title: 'Le message annonce un changement de coordonnées bancaires',
    technique:
      'Le cœur de la fraude au virement. Une facture attendue, un message qui annonce un nouveau ' +
      'RIB, et le paiement part chez l’attaquant. Le montant est souvent exact, le nom du ' +
      'fournisseur aussi — seul le compte change.',
    goal: 'Détourner un paiement que vous alliez faire de toute façon.',
    advice:
      'Ne payez pas sur la foi de ce message. Appelez votre correspondant au numéro que vous avez ' +
      'déjà, jamais celui indiqué ici.',
  },
  E4: {
    title: 'Le message demande des cartes cadeaux',
    technique:
      'Aucune entreprise ne règle quoi que ce soit en cartes cadeaux, et aucun dirigeant n’en ' +
      'demande à un collaborateur. Le procédé est prisé parce que les codes sont irréversibles et ' +
      'intraçables dès qu’ils sont transmis.',
    goal: 'Obtenir des fonds immédiatement disponibles et impossibles à récupérer.',
    advice:
      'N’achetez rien et ne transmettez aucun code. Vérifiez auprès de la personne concernée par ' +
      'un moyen que vous connaissez.',
  },
  E5: {
    title: 'Le message vous demande de transmettre votre code de vérification',
    technique:
      'Le code reçu par SMS est la dernière barrière quand votre mot de passe est déjà compromis. ' +
      'Il est conçu pour n’être saisi que sur la page officielle, jamais communiqué. Recevoir un ' +
      'code est normal ; qu’on vous demande de le renvoyer ne l’est jamais — aucun service ne le ' +
      'fait, par aucun canal.',
    goal:
      'Franchir la double authentification, souvent en temps réel pendant qu’une connexion est en ' +
      'cours sur votre compte.',
    advice:
      'Ne transmettez ce code à personne. Si vous en recevez un que vous n’avez pas demandé, ' +
      'changez votre mot de passe : quelqu’un le connaît déjà.',
  },
  E6: {
    title: 'Le message annonce une somme à recevoir',
    technique:
      'Remboursement, trop-perçu, colis en attente, gain. L’appât fonctionne parce qu’il s’appuie ' +
      'sur quelque chose de plausible — un remboursement possible, un colis commandé la veille.',
    goal:
      'Vous faire saisir vos coordonnées bancaires « pour recevoir » la somme, ou payer de petits ' +
      'frais pour la débloquer.',
    advice:
      'Vérifiez sur le site officiel, en tapant son adresse. Un remboursement réel vous y attend ' +
      'aussi ; un remboursement inventé, non.',
  },
  E7: {
    title: 'Le message vous appelle par une formule impersonnelle',
    technique:
      '« Cher client » de la part d’un organisme qui connaît votre nom, votre numéro de dossier et ' +
      'votre historique. L’expéditeur, lui, ne dispose que de votre adresse e-mail.',
    goal: 'Envoyer le même message à des milliers de destinataires sans rien savoir d’eux.',
    advice:
      'Signal faible à lui seul — beaucoup d’envois légitimes en nombre font de même. À lire avec ' +
      'le reste.',
  },
  E8: {
    title: 'Le message vous demande de ne pas en parler',
    technique:
      '« N’en parlez à personne », « je suis en réunion, répondez par mail ». Les deux formules ont ' +
      'le même but : empêcher la vérification par un autre canal, qui ferait tomber la fraude en ' +
      'trente secondes.',
    goal:
      'Vous isoler de vos collègues et de vos proches le temps d’obtenir le virement ou le document.',
    advice:
      'C’est précisément le moment d’en parler. Appelez la personne concernée sur son numéro ' +
      'habituel.',
  },
  E9: {
    title: 'Le message contient une menace',
    technique:
      'Prétendu enregistrement par la webcam, fausses poursuites, chantage. Ces messages sont ' +
      'envoyés en masse et ne reposent sur aucun contenu réel : c’est la honte et la peur qui font ' +
      'le travail, jamais la preuve — il n’y en a jamais.',
    goal: 'Obtenir un paiement rapide, généralement en cryptomonnaie.',
    advice:
      'Ne payez pas et ne répondez pas. Si un mot de passe réel est cité, il provient d’une fuite ' +
      'publique : changez-le partout où vous l’utilisez.',
  },

  // ── F — évasion des filtres ───────────────────────────────────────────────────────────────
  F1: {
    title: 'Du texte est masqué dans le message',
    technique:
      'Du contenu est présent dans le code du message mais invisible à l’écran : taille nulle, ' +
      'couleur du fond, ou masquage explicite. Il sert soit à diluer le score des filtres ' +
      'anti-spam, soit à cacher du texte qu’un autre système lira.',
    goal: 'Passer les filtres automatiques en leur montrant autre chose qu’à vous.',
    advice:
      'Traitez le message avec méfiance : un envoi légitime n’a aucune raison de cacher du texte.',
  },
  F4: {
    title: 'Le message est entièrement composé d’images',
    technique:
      'Aucun texte à lire, donc rien à analyser — ni pour les filtres, ni pour vous si les images ' +
      'ne se chargent pas. Tout le contenu est dans une image cliquable qui occupe la largeur du ' +
      'message.',
    goal: 'Échapper à toute analyse du texte, y compris celle de cette extension.',
    advice:
      'Ne cliquez pas sur l’image. Vérifiez l’adresse de destination avant tout, ou passez par le ' +
      'site officiel.',
  },
  F5: {
    title: 'Une partie du message est encodée',
    technique:
      'Du contenu est transmis sous forme encodée puis reconstruit par le navigateur à ' +
      'l’affichage. La page finale est normale ; ce qui transite ne l’est pas, et aucun analyseur ' +
      'ne peut lire ce qu’il ne sait pas décoder.',
    goal: 'Empêcher l’inspection du message par les filtres de votre messagerie.',
    advice:
      'Un gabarit légitime n’a rien à cacher à un filtre. Considérez ce message avec méfiance.',
  },
  F6: {
    title: 'Le message contient un pixel de suivi',
    technique:
      'Une image d’un pixel, invisible, dont le seul rôle est d’avertir l’expéditeur que vous avez ' +
      'ouvert le message — avec l’heure, votre adresse IP et souvent votre logiciel de messagerie.',
    goal:
      'Savoir que votre adresse est active et lue. Ce n’est pas une fraude : la quasi-totalité des ' +
      'newsletters commerciales font de même.',
    advice:
      'Aucune action nécessaire. Pour l’éviter à l’avenir, désactivez le chargement automatique des ' +
      'images distantes dans les réglages de votre messagerie.',
  },

  // ── G — contexte relationnel ──────────────────────────────────────────────────────────────
  G1: {
    title: 'Premier message reçu de ce domaine',
    technique:
      'Vous n’avez encore jamais reçu de courrier de ce domaine. Ce n’est pas suspect en soi — tout ' +
      'correspondant a un premier message — mais cela change la portée des autres signaux.',
    goal:
      'Rien à lui seul. Ce repère sert à distinguer une demande venant d’un habitué d’une demande ' +
      'venant d’un inconnu.',
    advice:
      'Aucune action particulière. Gardez ce contexte en tête en lisant les autres signaux.',
  },
  G2: {
    title: 'Le sujet annonce une réponse à une conversation qui n’existe pas',
    technique:
      'Un message réellement inséré dans un échange porte des références techniques au message ' +
      'précédent — c’est ainsi que votre messagerie les regroupe. Ici, il n’y en a aucune : seul le ' +
      '« Re: » du sujet a été écrit à la main.',
    goal:
      'Donner l’apparence d’un échange déjà engagé, qui n’est pas lu avec la méfiance réservée à un ' +
      'premier contact.',
    advice:
      'Cherchez le message d’origine dans votre boîte. S’il n’existe pas, la conversation n’a jamais ' +
      'eu lieu.',
  },
  G3: {
    title: 'Vous recevez habituellement cette marque depuis un autre domaine',
    technique:
      'Ce n’est pas le domaine qui est suspect, c’est l’écart avec votre propre historique. Si cet ' +
      'organisme vous écrit depuis le même domaine depuis des mois, un message venu d’ailleurs mérite ' +
      'un regard.',
    goal: 'Profiter de ce que vous reconnaissez le nom sans vérifier le domaine.',
    advice:
      'Comparez avec un ancien message du même organisme dans votre boîte : le domaine y sera visible.',
  },
  G4: {
    title: 'Ce correspondant écrit habituellement depuis une autre infrastructure',
    technique:
      'L’adresse est celle d’une personne que vous connaissez, mais le service qui a authentifié le ' +
      'message a changé. Cela arrive légitimement — un changement de prestataire — et cela arrive ' +
      'aussi quand un compte est compromis.',
    goal:
      'Utiliser un compte réel, dont l’adresse est déjà connue de vous, depuis un accès que ' +
      'l’attaquant contrôle.',
    advice:
      'Si le message demande une action inhabituelle, vérifiez par téléphone avant d’y donner suite.',
  },
  G5: {
    title: 'Le lien de désinscription mène chez un tiers sans rapport',
    technique:
      'L’en-tête de désinscription est technique et peu regardé, ce qui en fait un bon révélateur : ' +
      'un envoi légitime le fait pointer vers l’expéditeur ou son prestataire, tous deux ' +
      'identifiables.',
    goal:
      'Rien directement. Ce détail trahit une infrastructure d’envoi sans rapport avec l’identité ' +
      'annoncée.',
    advice:
      'N’utilisez pas ce lien de désinscription : sur un message frauduleux, il confirme surtout que ' +
      'votre adresse est lue.',
  },

  // ── H — caractères trompeurs ──────────────────────────────────────────────────────────────
  H1: {
    title: 'Un mot mélange plusieurs alphabets',
    technique:
      'Certaines lettres cyrilliques, grecques ou arméniennes sont visuellement identiques à des ' +
      'lettres latines. Un mot qui les mélange se lit normalement mais n’est pas composé des ' +
      'lettres qu’il paraît contenir. Aucune langue ne s’écrit ainsi.',
    goal:
      'Fabriquer un mot ou un domaine indiscernable à l’œil d’un nom légitime, tout en étant une ' +
      'chaîne totalement différente pour les machines.',
    advice:
      'Ne vous fiez pas à l’apparence du texte. Le caractère exact est indiqué ci-dessus : c’est lui ' +
      'qui compte, pas ce que vous lisez.',
  },
  H2: {
    title: 'Ce texte imite une adresse ou un nom que vous connaissez',
    technique:
      'Une fois chaque caractère ramené au caractère latin qu’il imite, cette chaîne devient ' +
      'exactement celle d’une marque, d’un contact ou de votre propre domaine. Elle en est pourtant ' +
      'différente : c’est la définition même d’une usurpation.',
    goal:
      'Vous faire lire un nom familier — le vôtre en particulier, cas le plus dangereux, car vous le ' +
      'reconnaissez sans le vérifier.',
    advice:
      'N’ouvrez pas ce lien et ne répondez pas. Comparez avec l’adresse réelle indiquée ci-dessus, ' +
      'caractère par caractère.',
  },
  H3: {
    title: 'Des caractères invisibles sont insérés dans le texte',
    technique:
      'Ces caractères ne s’affichent pas mais coupent les mots pour les machines : « mot de passe » ' +
      'avec un caractère invisible au milieu n’est plus « passe » pour un filtre, alors que vous le ' +
      'lisez normalement.',
    goal:
      'Contourner les filtres qui cherchent des mots-clés, tout en vous présentant un texte ' +
      'parfaitement lisible.',
    advice:
      'La version démasquée est affichée ci-dessus. Un message légitime n’a aucune raison de couper ' +
      'ses propres mots.',
  },
  H4: {
    title: 'Le sens de lecture est inversé',
    technique:
      'Un caractère de contrôle force l’affichage de droite à gauche à partir d’un point donné. Un ' +
      'fichier réellement nommé `facture.exe` peut ainsi s’afficher `factureexe.pdf`. Ce qui est ' +
      'écrit et ce qui est lu diffèrent, et rien ne le laisse voir.',
    goal:
      'Faire ouvrir un programme en le faisant passer pour un document, ou afficher une adresse ' +
      'différente de la vraie.',
    advice:
      'Fiez-vous à la version reconstituée ci-dessus, jamais à l’affichage. N’ouvrez pas ce fichier.',
  },
  H5: {
    title: 'Du texte est transporté en caractères invisibles',
    technique:
      'Un bloc de caractères Unicode reproduit tout l’alphabet sous une forme qui ne s’affiche ' +
      'nulle part. Un message peut ainsi transporter un texte complet que ni vous ni un filtre ne ' +
      'verrez, et qu’un autre système interprétera pourtant.',
    goal:
      'Faire passer des instructions ou du contenu à travers tout ce qui ne lit que ce qui ' +
      's’affiche.',
    advice:
      'Le texte caché est reconstitué ci-dessus. Aucun message légitime n’utilise ce procédé.',
  },
  H6: {
    title: 'Le texte emploie des caractères décoratifs',
    technique:
      'Lettres en gras Unicode, en pleine chasse ou en petites capitales : elles se lisent comme des ' +
      'lettres ordinaires mais n’en sont pas. Un filtre cherchant un nom de marque ne le trouvera ' +
      'pas ; votre œil, si.',
    goal:
      'Attirer l’attention dans une boîte encombrée, ou échapper aux filtres cherchant certains mots.',
    advice:
      'Signal faible : beaucoup d’envois commerciaux légitimes en usent. À lire avec le reste du ' +
      'message.',
  },
  H7: {
    title: 'Le domaine est écrit dans un alphabet non latin',
    technique:
      'Les domaines contenant des caractères non latins sont transmis sous une forme encodée ' +
      'commençant par « xn-- », que le navigateur réaffiche en lettres. Le procédé est légitime : il ' +
      'existe pour que chacun puisse enregistrer un domaine dans son écriture.',
    goal:
      'Rien à lui seul. C’est ce codage qui permet aux lettres trompeuses d’exister dans un nom de ' +
      'domaine.',
    advice:
      'Comparez la forme transmise et la forme affichée, toutes deux indiquées ci-dessus.',
  },
  H8: {
    title: 'Des accents sont empilés sur les mêmes lettres',
    technique:
      'Une lettre peut porter plusieurs accents superposés. Le français en emploie un, certaines ' +
      'langues jusqu’à deux. Au-delà, le rendu déborde et sert à faire diverger deux chaînes que ' +
      'l’œil lit comme identiques.',
    goal: 'Saturer l’affichage, ou contourner un filtre cherchant le mot sans ses accents.',
    advice:
      'La version sans accents est affichée ci-dessus. Un texte légitime n’empile pas les ' +
      'diacritiques.',
  },
};
