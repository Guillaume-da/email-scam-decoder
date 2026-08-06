import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { unwrapViewOm } from '../src/core/message-source/unwrap-view-om';

const SAMPLE = readFileSync(
  join(__dirname, 'fixtures/malicious/a-identity/a3-reply-to-mismatch.eml'),
  'utf8',
);

describe('unwrapViewOm', () => {
  it('rend tel quel un message déjà brut', () => {
    expect(unwrapViewOm(SAMPLE)).toBe(SAMPLE.trimStart());
  });

  it('extrait le message enveloppé dans un <pre>', () => {
    const escaped = SAMPLE.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const page = `<html><body><pre class="raw">${escaped}</pre></body></html>`;
    expect(unwrapViewOm(page)).toBe(SAMPLE.trimStart());
  });

  it('décode les entités numériques', () => {
    const page = '<pre>From: &#34;Test&#34; &lt;a@b.fr&gt;\r\n\r\ncorps</pre>';
    expect(unwrapViewOm(page)).toBe('From: "Test" <a@b.fr>\r\n\r\ncorps');
  });

  it("rend null sur une page qui n'est pas un message", () => {
    expect(unwrapViewOm('<html><body><p>Session expirée</p></body></html>')).toBeNull();
  });

  it('rend null sur un <pre> qui ne contient pas d\'en-tête RFC 822', () => {
    expect(unwrapViewOm('<pre>rien de tout cela</pre>')).toBeNull();
  });
});
