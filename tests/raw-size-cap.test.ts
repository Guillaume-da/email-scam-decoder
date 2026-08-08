import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Le plafond de taille du brut, sur les deux chemins qui y mènent.
 *
 * Le dépôt de fichier refusait déjà au-delà de dix mégaoctets ; le chemin webmail n'avait aucune
 * borne. La dissymétrie n'avait aucune justification, et elle allait dans le mauvais sens : un
 * fichier vient de l'utilisateur, un message vient de n'importe qui.
 *
 * Sans borne, `bytesToBinaryString` matérialise le message entier en chaîne — un caractère par
 * octet — que `runtime.sendMessage` sérialise ensuite en JSON. Une pièce jointe de plusieurs
 * dizaines de mégaoctets suffit à faire payer trois fois sa taille en mémoire et à figer l'onglet
 * avant que le moteur n'ait rien vu.
 *
 * Refusé, et **dit** : le §2.2 interdit de présenter en « aucun signal détecté » un message qu'on
 * n'a pas lu.
 */

const { store } = vi.hoisted(() => ({ store: new Map<string, unknown>() }));

vi.mock('wxt/browser', () => ({
  browser: {
    storage: {
      local: {
        get: (keys: string | string[]) => {
          const wanted = typeof keys === 'string' ? [keys] : keys;
          const found: Record<string, unknown> = {};
          for (const key of wanted) if (store.has(key)) found[key] = store.get(key);
          return Promise.resolve(found);
        },
        set: (entries: Record<string, unknown>) => {
          for (const [key, value] of Object.entries(entries)) store.set(key, value);
          return Promise.resolve();
        },
        remove: (keys: string | string[]) => {
          for (const key of typeof keys === 'string' ? [keys] : keys) store.delete(key);
          return Promise.resolve();
        },
      },
      onChanged: { addListener: () => undefined, removeListener: () => undefined },
    },
  },
}));

const { MAX_RAW_BYTES, MessageAccessError } = await import('../src/types/message-source');
const { createViewOmSource } = await import('../src/adapters/gmail/view-om-source');
const { MAX_IMPORT_BYTES, inspectEmlBytes } = await import('../src/core/message-source/eml-import');
const { GMAIL_HOST } = await import('../src/adapters/gmail/dom-probe');

/** Le message le plus court qui passe pour du RFC 822. */
const TINY = 'From: a@exemple.test\r\nSubject: x\r\n\r\ncorps\r\n';

function source() {
  return createViewOmSource({
    messageKey: 'gmail:0:msg-f:1',
    anchor: null as unknown as HTMLElement,
    locator: { permMsgId: 'msg-f:1', accountIndex: '0' },
  });
}

/**
 * Réponse `view=om` de la taille demandée, avec ou sans `Content-Length` annoncé.
 *
 * Rend l'espion posé sur `arrayBuffer` : c'est lui qui distingue les deux refus, l'un décidé sur
 * l'en-tête sans rien charger, l'autre après lecture.
 */
function respondWith(bytes: number, announce: boolean): ReturnType<typeof vi.fn> {
  const body = TINY + 'x'.repeat(Math.max(0, bytes - TINY.length));
  const arrayBuffer = vi.fn(() => Promise.resolve(new TextEncoder().encode(body).buffer));

  vi.stubGlobal('fetch', () =>
    Promise.resolve({
      ok: true,
      status: 200,
      headers: { get: (name: string) => (announce && name === 'content-length' ? `${bytes}` : null) },
      arrayBuffer,
    }),
  );
  return arrayBuffer;
}

beforeEach(() => {
  store.clear();
  vi.stubGlobal('location', { hostname: GMAIL_HOST, origin: `https://${GMAIL_HOST}` });
  // Le jeton `ik` est lu dans le monde page ou dans le source ; ni l'un ni l'autre n'existe ici.
  vi.stubGlobal('document', { documentElement: { innerHTML: 'GLOBALS = ["a1b2c3d4e5"]' } });
  vi.stubGlobal('window', {
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    postMessage: () => undefined,
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('plafond de taille du brut', () => {
  it('refuse sur le `Content-Length` annoncé, sans charger le corps', async () => {
    const arrayBuffer = respondWith(MAX_RAW_BYTES + 1, true);
    const failure = await source()
      .getRaw()
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(MessageAccessError);
    expect((failure as InstanceType<typeof MessageAccessError>).reason).toBe('message-too-large');
    // Tout l'intérêt de lire l'en-tête : ce qu'on refuse n'entre jamais en mémoire.
    expect(arrayBuffer).not.toHaveBeenCalled();
  });

  it('refuse aussi quand l’en-tête manque ou ment', async () => {
    const arrayBuffer = respondWith(MAX_RAW_BYTES + 1, false);
    const failure = await source()
      .getRaw()
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(MessageAccessError);
    expect((failure as InstanceType<typeof MessageAccessError>).reason).toBe('message-too-large');
    expect(arrayBuffer).toHaveBeenCalled();
  });

  it('laisse passer un message ordinaire', async () => {
    respondWith(4096, true);
    const raw = await source().getRaw();
    expect(raw.raw.byteLength).toBe(4096);
  });

  it('applique le même plafond au fichier déposé', () => {
    expect(MAX_IMPORT_BYTES).toBe(MAX_RAW_BYTES);
    const huge = new Uint8Array(MAX_RAW_BYTES + 1);
    huge.set(new TextEncoder().encode(TINY));
    expect(inspectEmlBytes(huge)).toEqual({ ok: false, reason: 'too-large' });
  });
});
