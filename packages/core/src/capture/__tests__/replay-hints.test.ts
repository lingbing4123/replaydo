// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { extractElementMeta } from '@/core/capture/dom/element-meta';
import { nthChildPath } from '@/core/capture/dom/nth-child-path';

describe('replay hints captured with an element', () => {
  it('keeps the id, the autocomplete tokens, the form action and a structural path', () => {
    document.body.innerHTML = `
      <form action="/session">
        <input id="email" name="email" type="text" autocomplete="username current-password" placeholder="Email">
        <button type="submit" data-testid="sign-in">Sign in</button>
      </form>
    `;

    const field = extractElementMeta(document.querySelector('input')!);
    const button = extractElementMeta(document.querySelector('button')!);

    expect(field).toMatchObject({
      id: 'email',
      autocomplete: 'username current-password',
      formAction: '/session',
      nthChild: 'body > form:nth-child(1) > input:nth-child(1)',
    });
    expect(button).toMatchObject({ id: null, autocomplete: null, formAction: '/session' });
  });

  it('stores no form action for an element outside a form', () => {
    document.body.innerHTML = '<button id="alone">Alone</button>';

    expect(extractElementMeta(document.querySelector('button')!)).toMatchObject({
      id: 'alone',
      formAction: null,
      autocomplete: null,
      nthChild: 'body > button:nth-child(1)',
    });
  });
});

describe('nthChildPath', () => {
  it('counts every sibling, not only the ones with the same tag', () => {
    document.body.innerHTML = '<main><h1>Title</h1><p>Text</p><a href="#">Link</a></main>';

    expect(nthChildPath(document.querySelector('a')!)).toBe('body > main:nth-child(1) > a:nth-child(3)');
  });

  it('stops at a shadow root instead of walking into the host page', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<ul><li>One</li><li>Two</li></ul>';

    expect(nthChildPath(root.querySelectorAll('li')[1]!)).toBe('ul > li:nth-child(2)');
  });
});
