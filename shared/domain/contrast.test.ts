import { describe, expect, it } from 'vitest';
import { parseColor } from './contrast.ts';

describe('parseColor', () => {
  it('reads long and short hex and rgb, and refuses the rest', () => {
    expect(parseColor('#2E6BFF')).toEqual([46, 107, 255]);
    expect(parseColor(' #fff ')).toEqual([255, 255, 255]);
    expect(parseColor('#1af')).toEqual([17, 170, 255]);
    expect(parseColor('rgb(1, 2, 3)')).toEqual([1, 2, 3]);
    expect(() => parseColor('blue')).toThrow('Unsupported color');
  });
});
