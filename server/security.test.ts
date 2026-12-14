/**
 * Guards from the briefing: the app never runs real commands and only listens
 * on 127.0.0.1. These checks read the source code itself.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { HOST, loadConfig } from './config.ts';

const root = fileURLToPath(new URL('../', import.meta.url));

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !name.endsWith('.test.ts') ? [path] : [];
  });
}

describe('safety guards', () => {
  it('no app code imports child_process or similar process APIs', () => {
    const offenders = ['client/src', 'server', 'shared']
      .flatMap((dir) => sourceFiles(join(root, dir)))
      .filter((file) =>
        /(['"](node:)?child_process['"]|process\.binding)/.test(readFileSync(file, 'utf8')),
      )
      .map((file) => relative(root, file));
    expect(offenders).toEqual([]);
  });

  it('listens only on the loopback interface', () => {
    expect(HOST).toBe('127.0.0.1');
    expect(loadConfig([], {}).host).toBe('127.0.0.1');
    const main = readFileSync(join(root, 'server', 'main.ts'), 'utf8');
    expect(main).toContain('hostname: config.host');
  });

  it('rejects an unsafe port setting', () => {
    expect(() => loadConfig([], { LARNAPE_PORT: '80' })).toThrow(/LARNAPE_PORT/);
  });
});
