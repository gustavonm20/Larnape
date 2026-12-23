// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { RichText, plainText } from './RichText.tsx';

afterEach(cleanup);

describe('RichText', () => {
  it('marks code and bold, one inside the other', () => {
    const { container } = render(<RichText text="Use `a ** b` e **veja `x`** aqui." />);
    expect(container.textContent).toBe('Use a ** b e veja x aqui.');
    expect([...container.querySelectorAll('code')].map((c) => c.textContent)).toEqual([
      'a ** b',
      'x',
    ]);
    expect(container.querySelector('strong')?.textContent).toBe('veja x');
  });

  it('never makes HTML out of a text', () => {
    const text = '<img src=x onerror=alert(1)> **<script>x</script>** `<b>`';
    const { container } = render(<RichText text={text} />);
    expect(container.querySelector('img, script, b')).toBeNull();
    expect(container.textContent).toContain('<img src=x onerror=alert(1)>');
  });

  it('closes a bold of one letter where it ends', () => {
    const { container } = render(<RichText text="O **i** de **ship** e **I** aqui." />);
    expect(container.textContent).toBe('O i de ship e I aqui.');
    expect([...container.querySelectorAll('strong')].map((b) => b.textContent)).toEqual([
      'i',
      'ship',
      'I',
    ]);
  });

  it('leaves marks without a pair alone', () => {
    expect(plainText('2 ** 3 e um ` solto')).toBe('2 ** 3 e um ` solto');
    expect(plainText('**on** e `the`')).toBe('on e the');
  });
});
