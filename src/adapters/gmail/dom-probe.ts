/**
 * Sonde DOM Gmail — la seule chose qu'on demande au DOM.
 *
 * Le DOM ne sert qu'à identifier *quel* message est ouvert et *quel* compte est actif. Il ne sert
 * jamais à extraire des preuves : Gmail réécrit les liens (`data-saferedirecturl`), proxifie les
 * images et normalise l'affichage, ce qui fausserait les catégories C et H.
 *
 * L'adresse du compte n'est volontairement pas lue ici : elle est dérivée de l'en-tête
 * `Delivered-To` du message brut en phase 1, ce qui supprime une dépendance au DOM.
 */

export type GmailTarget = {
  /** Identifiant permanent du message ouvert, tel qu'attendu par `view=om`. */
  permMsgId: string;
  /** Index de compte de l'URL `/mail/u/N/`. Vaut `'0'` par défaut. */
  accountIndex: string;
};

/** `/mail/u/1/#inbox/...` → `'1'`. */
export function readAccountIndex(pathname: string = location.pathname): string {
  return /\/mail\/u\/(\d+)\b/.exec(pathname)?.[1] ?? '0';
}

/**
 * Trouve le message actuellement déplié.
 *
 * Un fil peut contenir plusieurs messages : c'est le cas que la matrice de validation surveille.
 * Gmail replie les messages lus et laisse le message ouvert monté avec son corps visible
 * (`.a3s`). On retient le dernier message déplié du fil, qui est celui affiché à l'écran.
 */
export function findOpenMessage(root: ParentNode = document): GmailTarget | null {
  const candidates = Array.from(root.querySelectorAll<HTMLElement>('[data-message-id]'));
  const expanded = candidates.filter((el) => el.querySelector('.a3s'));
  const target = expanded.at(-1) ?? candidates.at(-1);
  if (!target) return null;

  const permMsgId = readPermMsgId(target);
  if (!permMsgId) return null;

  return { permMsgId, accountIndex: readAccountIndex() };
}

/**
 * Gmail expose l'identifiant sous deux formes selon les vues :
 * `data-message-id="#msg-f:1837..."` et `data-legacy-message-id="1837..."`.
 * `view=om` attend la forme `msg-f:<id>`.
 */
export function readPermMsgId(el: HTMLElement): string | null {
  const raw = el.getAttribute('data-message-id');
  if (raw) {
    const normalized = raw.replace(/^#/, '');
    if (/^msg-[af]:\d+$/.test(normalized)) return normalized;
  }

  const legacy = el.getAttribute('data-legacy-message-id');
  if (legacy && /^[0-9a-f]+$/i.test(legacy)) return `msg-f:${BigInt(`0x${legacy}`).toString(10)}`;

  return null;
}
