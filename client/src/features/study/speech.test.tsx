// @vitest-environment jsdom
/** Listening, dictation and building sentences, with a fake voice and without one. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { installFakeApi, renderApp } from '../../test/render.tsx';
import type { ExerciseView, LessonPage } from '../../../../shared/schemas/lesson.ts';
import { markMissedWords } from '../player/answers.ts';
import { echoTime, pickVoices, voiceFor } from './speech.ts';
import { DICTATION, SENTENCE, lessonPage, quietPerson } from './testLesson.ts';

const voice = (name: string, lang: string, localService = true) =>
  ({ name, lang, localService, default: false, voiceURI: name }) as SpeechSynthesisVoice;

interface Said {
  text: string;
  rate: number;
  voice: string | undefined;
}

/** Speaks at once: each utterance ends in the next tick. */
function fakeSpeech(voices: SpeechSynthesisVoice[]) {
  const said: Said[] = [];
  const target = new EventTarget();
  const synth = Object.assign(target, {
    voices,
    getVoices: () => synth.voices,
    speak(u: SpeechSynthesisUtterance) {
      said.push({ text: u.text, rate: u.rate, voice: u.voice?.name });
      setTimeout(() => u.onend?.(new Event('end') as SpeechSynthesisEvent), 0);
    },
    cancel: vi.fn(),
    resume: vi.fn(),
  });
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      text: string;
      constructor(text: string) {
        this.text = text;
      }
    },
  );
  Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  return { said, synth };
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(window, 'speechSynthesis');
});

function openPractice(practice: ExerciseView[], content?: LessonPage['lesson']['content']) {
  const page = lessonPage({ videos: [] });
  const lesson = { ...page.lesson, practice, ...(content && { content }) };
  const api = installFakeApi({
    people: [quietPerson()],
    lessons: { 'sql-um': { ...page, lesson } },
  });
  renderApp('/licao/sql-um');
  return api;
}

describe('voices', () => {
  it('prefers American English on this device, and never picks a server voice alone', () => {
    const list = [
      voice('Online', 'en-US', false),
      voice('Zarvox', 'en-US'),
      voice('Daniel', 'en-GB'),
      voice('Maria', 'pt-BR'),
      voice('Aria', 'en_US'),
    ];
    expect(pickVoices(list, false).map((v) => v.name)).toEqual(['Aria', 'Daniel', 'Zarvox']);
    expect(pickVoices([list[0]!], false)).toEqual([]);
    expect(pickVoices([list[0]!], true)).toHaveLength(1);
  });

  it('gives each person of a dialogue a voice or a pitch of their own', () => {
    const [a, b] = [voice('A', 'en-US'), voice('B', 'en-US')];
    expect(voiceFor([a, b], 0).voice).not.toBe(voiceFor([a, b], 1).voice);
    expect(voiceFor([a], 0).pitch).not.toBe(voiceFor([a], 1).pitch);
    expect(echoTime('Hi.', 200)).toBeGreaterThan(1_000);
  });
});

describe('dictation', () => {
  it('plays normally and slowly, only after a click, and shows what got away', async () => {
    const user = userEvent.setup();
    const { said } = fakeSpeech([voice('Aria', 'en-US')]);
    const { calls } = openPractice([DICTATION]);
    await user.click(await screen.findByRole('button', { name: 'Praticar' }));
    const practice = screen.getByRole('region', { name: 'Praticar' });
    expect(said).toEqual([]);
    await user.click(within(practice).getByRole('button', { name: 'Ouvir' }));
    await user.click(await within(practice).findByRole('button', { name: 'Ouvir devagar' }));
    expect(said.map((s) => s.text)).toEqual([
      'I work on the network team.',
      'I work on the network team.',
    ]);
    expect(said[1]!.rate).toBeLessThan(said[0]!.rate);

    await user.type(within(practice).getByLabelText(/O que você ouviu/), 'i work on network team');
    await user.keyboard('{Enter}');
    expect((await within(practice).findAllByText(/^Quase:/)).length).toBeGreaterThan(0);
    expect([...practice.querySelectorAll('u')].map((u) => u.textContent)).toEqual(['the']);
    await waitFor(() =>
      expect(calls.find((c) => c.path === '/api/attempts')?.body).toMatchObject({
        exerciseType: 'dictation',
        correct: false,
      }),
    );
  });

  it('lets go on without hearing, without counting a mistake', async () => {
    const user = userEvent.setup();
    const { calls } = openPractice([DICTATION]);
    await user.click(await screen.findByRole('button', { name: 'Praticar' }));
    const practice = screen.getByRole('region', { name: 'Praticar' });
    // jsdom has no speechSynthesis: the page says so instead of breaking.
    expect(within(practice).getByText('Este navegador não tem uma voz em inglês')).toBeTruthy();
    expect(within(practice).getByRole('button', { name: 'Ouvir' })).toHaveProperty(
      'disabled',
      true,
    );
    await user.click(within(practice).getByRole('button', { name: 'Não consigo ouvir agora' }));
    expect(within(practice).getByText('Resposta certa')).toBeTruthy();
    await user.click(within(practice).getByRole('button', { name: 'Ver como foi' }));
    expect(within(practice).getByRole('heading', { name: 'Prática concluída' })).toBeTruthy();
    expect(calls.some((c) => c.path === '/api/attempts')).toBe(false);
  });

  it('asks before using a voice that runs on a server', async () => {
    const user = userEvent.setup();
    const { said, synth } = fakeSpeech([]);
    openPractice([DICTATION]);
    await user.click(await screen.findByRole('button', { name: 'Praticar' }));
    const practice = screen.getByRole('region', { name: 'Praticar' });
    const listen = within(practice).getByRole('button', { name: 'Ouvir' });
    // The voices arrive late, and only a remote one.
    synth.voices = [voice('Online Aria', 'en-US', false)];
    act(() => void synth.dispatchEvent(new Event('voiceschanged')));
    expect(listen).toHaveProperty('disabled', true);
    await user.click(await within(practice).findByRole('button', { name: 'Usar essa voz' }));
    await user.click(listen);
    expect(said).toEqual([expect.objectContaining({ voice: 'Online Aria' })]);
    expect(within(practice).getByRole('button', { name: 'Parar de usar' })).toBeTruthy();
  });

  it('marks only the words that were missed', () => {
    const missed = (written: string) =>
      markMissedWords('A follow-up on the ticket.', written)
        .filter((w) => w.missed)
        .map((w) => w.text);
    expect(missed('a follow up on the ticket')).toEqual([]);
    expect(missed('a follow on ticket')).toEqual(['follow-up', 'the']);
    expect(missed('')).toHaveLength(5);
  });
});

describe('build a sentence', () => {
  it('takes repeated words, gives them back, and works with the keyboard', async () => {
    const user = userEvent.setup();
    const { calls } = openPractice([SENTENCE]);
    await user.click(await screen.findByRole('button', { name: 'Praticar' }));
    const bank = screen.getByRole('group', { name: 'Palavras para usar' });
    const pick = async (word: string) => {
      const free = within(bank)
        .getAllByRole('button', { name: word })
        .find((b) => b.getAttribute('aria-disabled') !== 'true')!;
      free.focus();
      await user.keyboard('{Enter}');
    };
    await pick('than');
    await user.click(screen.getByRole('button', { name: 'Tirar "than" da frase' }));
    expect(document.activeElement?.textContent).toBe('than');
    for (const word of ['the', 'more', 'the', 'better']) await pick(word);
    expect(screen.getByText('Sua frase: the more the better')).toBeTruthy();

    const practice = screen.getByRole('region', { name: 'Praticar' });
    await user.click(within(practice).getByRole('button', { name: 'Conferir' }));
    expect((await within(practice).findAllByText('Certo!')).length).toBeGreaterThan(0);
    await waitFor(() =>
      expect(calls.find((c) => c.path === '/api/attempts')?.body).toMatchObject({
        correct: true,
        answer: { type: 'build-sentence', words: ['the', 'more', 'the', 'better'] },
      }),
    );
  });
});

describe('dialogue', () => {
  const line = (who: string, en: string) => ({ who, en, pt: `(${en})` });
  const page = (lines: ReturnType<typeof line>[]): LessonPage['lesson']['content'] => [
    { dialogue: { title: 'Conversa', lines } },
  ];

  it('plays the whole conversation in order, with a voice for each person', async () => {
    const user = userEvent.setup();
    const { said } = fakeSpeech([voice('Aria', 'en-US'), voice('Guy', 'en-US')]);
    openPractice([SENTENCE], page([line('Ana', 'Hi.'), line('Bo', 'Hello.')]));
    expect(await screen.findByText('Hi.')).toBeTruthy();
    expect(screen.queryByText('(Hi.)')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Tradução' }));
    expect(screen.getByText('(Hi.)')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Ouvir a conversa' }));
    await waitFor(() => expect(said).toHaveLength(2));
    expect(said.map((s) => [s.text, s.voice])).toEqual([
      ['Hi.', 'Aria'],
      ['Hello.', 'Guy'],
    ]);
  });

  it('waits for the person in "Fale junto"', async () => {
    const user = userEvent.setup();
    const { said } = fakeSpeech([voice('Aria', 'en-US')]);
    openPractice([SENTENCE], page([line('Ana', 'Hi.'), line('Bo', 'Hello.')]));
    await user.click(await screen.findByRole('button', { name: 'Fale junto' }));
    expect(await screen.findByText('Sua vez: repita')).toBeTruthy();
    expect(said).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Parar' }));
    expect(screen.queryByText('Sua vez: repita')).toBeNull();
  });

  it('shows a text of one person as a text, with the name once', async () => {
    openPractice([SENTENCE], page([line('E-mail', 'Hi all.'), line('E-mail', 'Thanks.')]));
    expect(await screen.findByRole('button', { name: 'Ouvir o texto' })).toBeTruthy();
    expect(screen.getAllByText('E-mail')).toHaveLength(1);
  });
});
