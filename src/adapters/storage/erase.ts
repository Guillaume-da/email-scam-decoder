import { clearCache } from '../gmail/raw-cache';
import { clearContactBook } from './contact-book';
import { clearPreferences } from './preferences';

/**
 * Efface tout ce que l'extension conserve sur la machine.
 *
 * La politique de confidentialité annonce un moyen d'effacement ; ce fichier est ce moyen. Jusqu'ici
 * la seule voie complète était la désinstallation, ce qui revenait à dire à quelqu'un qui veut
 * retirer ses données qu'il doit d'abord renoncer à l'outil.
 *
 * Les trois espaces sont effacés ensemble, et c'est le point : le cache des bruts contient du
 * courrier, le carnet contient une liste de correspondants, les exclusions en contiennent une
 * autre. En laisser un seul debout viderait la promesse de son sens.
 *
 * `Promise.allSettled` et non `Promise.all` : si un des trois échoue, les deux autres doivent quand
 * même partir. Un effacement partiel vaut mieux qu'un effacement abandonné à la première erreur —
 * et l'appelant est prévenu.
 */
export async function eraseLocalData(): Promise<void> {
  const outcomes = await Promise.allSettled([
    clearCache(),
    clearContactBook(),
    clearPreferences(),
  ]);

  const failed = outcomes.filter((outcome) => outcome.status === 'rejected');
  if (failed.length > 0) {
    throw new Error(`${failed.length} espace(s) de stockage n'ont pas pu être effacés`);
  }
}
