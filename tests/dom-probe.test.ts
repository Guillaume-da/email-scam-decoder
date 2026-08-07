import { describe, expect, it } from 'vitest';
import {
  detectInterface,
  findOpenMessageElement,
  looksLikeMessageView,
  probe,
  readAccountIndex,
  readPermMsgId,
} from '../src/adapters/gmail/dom-probe';

/**
 * Résilience de la sonde DOM (§9, phase 6).
 *
 * C'est la seule dépendance de l'extension à un rendu que personne ne contrôle : Gmail change son
 * HTML sans préavis, et une classe renommée suffirait à rendre l'extension muette. On ne peut pas
 * empêcher ce changement — on peut refuser de dépendre d'un unique attribut, et faire en sorte
 * qu'une panne se diagnostique au lieu de se deviner.
 *
 * Les tests tournent sans navigateur : la sonde reçoit un `ParentNode`, un objet minimal suffit à
 * décrire le DOM qu'on veut lui présenter — y compris celui qu'on espère ne jamais rencontrer.
 */

type FakeElement = {
  attributes: Record<string, string>;
  body?: string;
};

/** Un DOM factice réduit à ce que la sonde interroge : `querySelectorAll` et `querySelector`. */
function fakeRoot(elements: FakeElement[]): ParentNode {
  const nodes = elements.map((element) => ({
    getAttribute: (name: string): string | null => element.attributes[name] ?? null,
    querySelector: (selector: string): unknown =>
      element.body !== undefined && selector === element.body ? {} : null,
  }));

  return {
    querySelectorAll: (selector: string): unknown[] =>
      nodes.filter((_, index) => {
        const attribute = selector.replace(/^\[|\]$/g, '');
        return elements[index]?.attributes[attribute] !== undefined;
      }),
  } as unknown as ParentNode;
}

describe('lecture de l’URL', () => {
  it('lit l’index de compte, avec zéro par défaut', () => {
    expect(readAccountIndex('/mail/u/2/')).toBe('2');
    expect(readAccountIndex('/mail/u/0/')).toBe('0');
    expect(readAccountIndex('/chat/')).toBe('0');
  });

  it('distingue les interfaces servies sous le même domaine', () => {
    // Sans ce test, une interface non prise en charge se signale par « 0 élément trouvé », ce qui
    // se lit comme un sélecteur périmé et envoie le débogage dans la mauvaise direction.
    expect(detectInterface('/mail/u/0/')).toBe('desktop');
    expect(detectInterface('/mail/mu/mp/')).toBe('mobile');
    expect(detectInterface('/mail/h/')).toBe('basic-html');
    expect(detectInterface('/chat/u/0/')).toBe('unknown');
  });

  it('reconnaît une vue de message à son URL', () => {
    expect(looksLikeMessageView('#inbox/FMfcgzGxSbpKPGCsBqDLmLGQCmSxBSdN')).toBe(true);
    expect(looksLikeMessageView('#inbox')).toBe(false);
    expect(looksLikeMessageView('#search/facture')).toBe(false);
  });
});

describe('identifiant de message', () => {
  const element = (attributes: Record<string, string>): HTMLElement =>
    ({ getAttribute: (name: string) => attributes[name] ?? null }) as unknown as HTMLElement;

  it('accepte la forme moderne, avec ou sans dièse', () => {
    expect(readPermMsgId(element({ 'data-message-id': '#msg-f:1837' }))).toBe('msg-f:1837');
    expect(readPermMsgId(element({ 'data-message-id': 'msg-a:42' }))).toBe('msg-a:42');
  });

  it('convertit la forme héritée, qui est en hexadécimal', () => {
    // `view=om` attend l'identifiant décimal : livrer l'hexadécimal tel quel donnerait une requête
    // qui échoue sans rien dire de sa cause.
    expect(readPermMsgId(element({ 'data-legacy-message-id': '1a' }))).toBe('msg-f:26');
  });

  it('refuse une valeur qu’il ne sait pas interpréter', () => {
    expect(readPermMsgId(element({ 'data-message-id': 'thread-f:1837' }))).toBeNull();
    expect(readPermMsgId(element({}))).toBeNull();
  });
});

describe('recherche du message ouvert', () => {
  it('retient le dernier message déplié du fil', () => {
    const root = fakeRoot([
      { attributes: { 'data-message-id': 'msg-f:1' }, body: '.a3s' },
      { attributes: { 'data-message-id': 'msg-f:2' } },
      { attributes: { 'data-message-id': 'msg-f:3' }, body: '.a3s' },
    ]);
    expect(readPermMsgId(findOpenMessageElement(root) as HTMLElement)).toBe('msg-f:3');
  });

  it('accepte le second marqueur de corps', () => {
    // Deux marqueurs valent mieux qu'un : `.a3s` renommé ne doit pas suffire à tout casser.
    const root = fakeRoot([{ attributes: { 'data-message-id': 'msg-f:9' }, body: '.ii' }]);
    expect(readPermMsgId(findOpenMessageElement(root) as HTMLElement)).toBe('msg-f:9');
  });

  it('retombe sur l’attribut hérité quand le premier disparaît', () => {
    const root = fakeRoot([{ attributes: { 'data-legacy-message-id': '2a' }, body: '.a3s' }]);
    expect(readPermMsgId(findOpenMessageElement(root) as HTMLElement)).toBe('msg-f:42');
  });

  it('analyse quand même un message sans corps identifiable', () => {
    // Marqueur de corps renommé : on perd la certitude que le message est déplié, pas l'analyse.
    const root = fakeRoot([{ attributes: { 'data-message-id': 'msg-f:7' } }]);
    expect(findOpenMessageElement(root)).not.toBeNull();
  });

  it('ne trouve rien quand il n’y a rien', () => {
    expect(findOpenMessageElement(fakeRoot([]))).toBeNull();
  });
});

describe('diagnostic', () => {
  it('nomme le sélecteur retenu et ce qu’il a vu', () => {
    const report = probe(
      fakeRoot([
        { attributes: { 'data-message-id': 'msg-f:1' }, body: '.a3s' },
        { attributes: { 'data-message-id': 'msg-f:2' } },
      ]),
    );
    expect(report).toEqual({ selector: '[data-message-id]', candidates: 2, expanded: 1 });
  });

  it('dit qu’il n’a rien trouvé plutôt que de rendre un rapport vide', () => {
    expect(probe(fakeRoot([]))).toEqual({ selector: null, candidates: 0, expanded: 0 });
  });
});
