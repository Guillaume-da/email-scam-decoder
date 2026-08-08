/**
 * Reconnaissance d'un message RFC 822, indépendante du webmail qui l'a produit.
 *
 * Chaque adaptateur reçoit sa réponse dans un emballage différent — un `<pre>` chez Gmail, du JSON
 * ailleurs — mais tous doivent répondre à la même question avant de rendre quoi que ce soit au
 * moteur : ce que je tiens est-il vraiment un message ? Sans ce contrôle, un emballage inattendu
 * partirait au parseur, qui en tirerait un message vide plutôt qu'une erreur — donc « aucun signal
 * détecté » sur un message dont on n'a rien lu, ce que le §2.2 interdit.
 */

/**
 * Une réponse est déjà brute si elle commence par un champ d'en-tête.
 *
 * La RFC 5322 autorise n'importe quel caractère imprimable hors deux-points dans un nom de champ,
 * `<` compris — un motif littéral prendrait donc `<pre>From: …` pour un en-tête. On s'en tient
 * aux noms réellement émis : lettre initiale, puis lettres, chiffres et tirets.
 */
export function looksLikeRfc822(text: string): boolean {
  const firstLine = text.slice(0, 998).split(/\r?\n/, 1)[0] ?? '';
  return /^[A-Za-z][A-Za-z0-9-]*:\s/.test(firstLine);
}
