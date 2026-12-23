/**
 * `npm run videos:check`: asks YouTube, one video at a time, whether every entry of
 * content/videos.yaml still exists with the same title and channel (docs/adr/0023).
 * It only reads public data (oEmbed) and changes no file. Exits 1 when a video is gone.
 * The length is not checked here: oEmbed does not give it.
 */
import { readFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { parse } from 'yaml';
import { z } from 'zod';
import { videosFileSchema, type Video } from '../shared/schemas/content.ts';

const PAUSE_MS = 700;
const RETRY_MS = 5_000;
const TIMEOUT_MS = 15_000;

const LABELS = {
  ok: 'ok',
  title: 'título mudou',
  channel: 'canal mudou',
  gone: 'não existe mais',
  blocked: 'não pode ser incorporado',
  silent: 'sem resposta',
} as const;
type Status = keyof typeof LABELS;

interface Finding {
  status: Status;
  detail?: string;
}

const oembedSchema = z.object({ title: z.string(), author_name: z.string() });

/** The same text typed with other spaces or accents composed differently is not a change. */
const tidy = (text: string) => text.normalize('NFC').replace(/\s+/g, ' ').trim();

async function ask(video: Video): Promise<Finding[]> {
  const url = new URL('https://www.youtube.com/oembed');
  url.searchParams.set('format', 'json');
  url.searchParams.set('url', `https://www.youtube.com/watch?v=${video.id}`);

  let response: Response;
  let body: unknown;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (response.ok) body = await response.json();
  } catch (error) {
    return [{ status: 'silent', detail: error instanceof Error ? error.message : String(error) }];
  }

  if (response.status === 400 || response.status === 404) return [{ status: 'gone' }];
  if (response.status === 401 || response.status === 403) {
    return [
      {
        status: 'blocked',
        detail: video.embeddable
          ? 'está como embeddable: true; confira se ficou privado ou se o canal desligou a incorporação'
          : 'já anotado no arquivo; título e canal não foram comparados',
      },
    ];
  }
  // Too many requests, or a problem on YouTube's side: it says nothing about the video.
  if (!response.ok) return [{ status: 'silent', detail: `HTTP ${response.status}` }];

  const answer = oembedSchema.safeParse(body);
  if (!answer.success) return [{ status: 'silent', detail: 'resposta em formato inesperado' }];

  const { title, author_name: channel } = answer.data;
  const findings: Finding[] = [];
  if (tidy(title) !== tidy(video.title)) {
    findings.push({ status: 'title', detail: `agora é "${tidy(title)}"` });
  }
  if (tidy(channel) !== tidy(video.channel)) {
    findings.push({ status: 'channel', detail: `agora é "${tidy(channel)}"` });
  }
  return findings.length > 0 ? findings : [{ status: 'ok' }];
}

const file = new URL('../content/videos.yaml', import.meta.url);
const videos = videosFileSchema.parse(parse(await readFile(file, 'utf8')));
const counts = new Map<Status, number>();

console.log(`Conferindo ${videos.length} vídeos no YouTube, um por vez.\n`);
for (const [index, video] of videos.entries()) {
  if (index > 0) await sleep(PAUSE_MS);
  let findings = await ask(video);
  if (findings.some((f) => f.status === 'silent')) {
    await sleep(RETRY_MS);
    findings = await ask(video);
  }
  for (const { status, detail } of findings) {
    counts.set(status, (counts.get(status) ?? 0) + 1);
    const line = `[${LABELS[status]}] ${video.id}  ${video.topic}  "${video.title}" (${video.channel})`;
    console.log(detail ? `${line}\n    ${detail}` : line);
  }
}

console.log('\nResumo:');
for (const status of Object.keys(LABELS) as Status[]) {
  console.log(`  ${LABELS[status]}: ${counts.get(status) ?? 0}`);
}

if (counts.has('gone')) {
  console.error('\nTroque ou retire de content/videos.yaml os vídeos que não existem mais.');
  process.exitCode = 1;
}
