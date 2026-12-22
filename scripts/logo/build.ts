/**
 * `npm run logo:build`: writes the logo files and the brand sheet to docs/marca/,
 * and the pieces the app uses (the lockup paths, the favicon and the phone icons).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { appFiles, appIcons, logoFiles } from './files.ts';
import { brandSheet } from './sheet.ts';

const root = new URL('../../', import.meta.url);
const outDir = fileURLToPath(new URL('docs/marca/', root));
mkdirSync(outDir, { recursive: true });

const files = { ...logoFiles(), 'index.html': brandSheet() };
for (const [name, content] of Object.entries(files)) writeFileSync(outDir + name, content);
const app = { ...appFiles(), ...appIcons() };
for (const [path, content] of Object.entries(app)) {
  writeFileSync(fileURLToPath(new URL(path, root)), content);
}
console.log(
  `Marca: ${Object.keys(files).length} arquivos em docs/marca/ e ${Object.keys(app).length} no app.`,
);
