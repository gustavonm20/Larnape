/** `npm run content:validate`: checks every file in content/ against its schema. */
import { fileURLToPath } from 'node:url';
import { ContentError, loadContent } from '../server/content/load.ts';

const contentDir = fileURLToPath(new URL('../content/', import.meta.url));

try {
  const content = await loadContent(contentDir);
  console.log(
    `Conteúdo válido: ${content.seasons.length} temporadas, ${content.milestoneRules.length} regras de marcos, ${content.decks.length} baralhos (${content.decks.reduce((n, d) => n + d.cards.length, 0)} cards), ${content.episodes.length} episódios e ${content.exercises.length} exercícios (${new Set(content.exercises.map((e) => e.type)).size} tipos).`,
  );
} catch (error) {
  if (error instanceof ContentError) {
    console.error('Conteúdo inválido:');
    for (const problem of error.problems) console.error(`  - ${problem}`);
    process.exit(1);
  }
  throw error;
}
