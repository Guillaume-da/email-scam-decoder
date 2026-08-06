/**
 * Récupération du jeton `ik` — le point dur de l'option A.
 *
 * `ik` vit dans `window.GLOBALS`, dans le monde page. Le content script s'exécute dans un monde
 * isolé et ne voit pas cette variable. Deux voies, dans cet ordre :
 *
 * 1. un content script `world: 'MAIN'` qui répond par `postMessage` ;
 * 2. une lecture du source de la page, où `GLOBALS` apparaît en clair.
 *
 * Si les deux échouent, c'est le critère d'arrêt de l'option A : on bascule sur l'option B
 * (Gmail API). Voir docs/adr/001-acces-message.md.
 */

export const IK_REQUEST = 'decodeur:ik-request';
export const IK_RESPONSE = 'decodeur:ik-response';

const IK_SHAPE = /^[0-9a-f]{6,32}$/i;

/** Voie 1 : demander au monde page. */
export function requestIkFromMainWorld(timeoutMs = 2000): Promise<string | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      window.removeEventListener('message', onMessage);
      resolve(null);
    }, timeoutMs);

    function onMessage(event: MessageEvent) {
      if (event.source !== window) return;
      const data = event.data as { type?: string; ik?: string } | null;
      if (data?.type !== IK_RESPONSE) return;
      clearTimeout(timer);
      window.removeEventListener('message', onMessage);
      resolve(typeof data.ik === 'string' && IK_SHAPE.test(data.ik) ? data.ik : null);
    }

    window.addEventListener('message', onMessage);
    window.postMessage({ type: IK_REQUEST }, location.origin);
  });
}

/**
 * Voie 2 : lire le source de la page.
 *
 * Gmail sérialise `GLOBALS` dans un `<script>` inline. Les formes rencontrées varient d'une
 * version à l'autre — d'où plusieurs motifs plutôt qu'un seul, plus fragile.
 */
export function scrapeIkFromPage(html: string = document.documentElement.innerHTML): string | null {
  const patterns = [
    /["']ik["']\s*:\s*["']([0-9a-f]{6,32})["']/i,
    /[?&]ik=([0-9a-f]{6,32})\b/i,
    /GLOBALS\s*=\s*\[[^\]]*?["']([0-9a-f]{8,32})["']/i,
  ];
  for (const pattern of patterns) {
    const found = pattern.exec(html)?.[1];
    if (found && IK_SHAPE.test(found)) return found;
  }
  return null;
}

/**
 * `ik` est constant pour un compte et une session : le redemander à chaque message coûte 120 à
 * 190 ms d'attente derrière le rendu de Gmail, pour une valeur inchangée. On le résout une fois.
 */
let cachedIk: string | null = null;

export async function resolveIk(): Promise<string | null> {
  if (cachedIk !== null) return cachedIk;
  cachedIk = (await requestIkFromMainWorld()) ?? scrapeIkFromPage();
  return cachedIk;
}

/** À appeler si une requête `view=om` est rejetée : le jeton a pu être renouvelé. */
export function forgetIk(): void {
  cachedIk = null;
}
