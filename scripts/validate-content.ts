/**
 * `npm run content:validate`: checks every file in content/ against its schema.
 * With a file name (`node scripts/validate-content.ts licoes/sql.yaml`), shows only
 * the problems of that file, for whoever is writing one lesson file.
 */
import { fileURLToPath } from 'node:url';
import { ContentError, loadContent } from '../server/content/load.ts';

const contentDir = fileURLToPath(new URL('../content/', import.meta.url));
const only = process.argv[2]?.replaceAll('\\', '/');

try {
  const content = await loadContent(contentDir);
  console.log(
    `Conteúdo válido: ${content.seasons.length} temporadas, ${content.milestoneRules.length} regras de marcos, ${content.decks.length} baralhos (${content.decks.reduce((n, d) => n + d.cards.length, 0)} cards), ${content.lessons.length} lições, ${content.videos.length} vídeos e ${content.exercises.length} exercícios (${new Set(content.exercises.map((e) => e.type)).size} tipos).`,
  );
} catch (error) {
  if (!(error instanceof ContentError)) throw error;
  // Repeated ids are reported as "licoes › …", without a file: always worth showing.
  const problems = error.problems.filter((p) => {
    const path = p.replaceAll('\\', '/');
    return !only || path.startsWith(only) || path.startsWith('licoes ›');
  });
  if (problems.length > 0) {
    console.error('Conteúdo inválido:');
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exit(1);
  }
  console.log(`${only}: válido.`);
}
