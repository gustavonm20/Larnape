/**
 * Lessons and topics (docs/adr/0023): what to study today, the page of a topic,
 * one lesson ready to study and a practice round. Nothing is ever locked: the
 * order is a suggestion, and every topic is open to everyone.
 */
import type { Content } from '../content/load.ts';
import type { IsoDate } from '../../shared/domain/calendar.ts';
import { lessonMinutes, pickPractice, type PracticeHistory } from '../../shared/domain/lesson.ts';
import { isRestDay, rankTopics, type TopicStanding } from '../../shared/domain/recommend.ts';
import { computePriorities, focusFundamentals } from '../../shared/domain/personalize.ts';
import {
  DECK_TOPICS,
  lessonExercises,
  type DeckTopic,
  type Lesson,
} from '../../shared/schemas/content.ts';
import type { ActivityState, TopicMastery } from '../../shared/schemas/engine.ts';
import {
  localize,
  type LessonPage,
  type LessonStatus,
  type LessonSummary,
  type PracticeRound,
  type StudyToday,
  type TopicPage,
  type TopicSummary,
} from '../../shared/schemas/lesson.ts';
import type { Language, Profile, Settings } from '../../shared/schemas/profile.ts';

/** What these functions need to know about the person, already read from the database. */
export interface StudyState {
  language: Language;
  progress: readonly ActivityState[];
  mastery: readonly TopicMastery[];
}

function statusOf(progress: ActivityState | undefined): LessonStatus {
  if (!progress) return 'not-started';
  if (progress.status === 'done' && progress.mastered) return 'mastered';
  return progress.status;
}

const isFinished = (status: LessonStatus) =>
  status === 'done' || status === 'mastered' || status === 'skipped';

function summaries(content: Content, topic: DeckTopic, state: StudyState): LessonSummary[] {
  const withVideo = new Set(content.videos.flatMap((v) => v.lessons));
  return content.lessons
    .filter((lesson) => lesson.topic === topic)
    .map((lesson) => ({
      id: lesson.id,
      topic: lesson.topic,
      group: localize(lesson.group, state.language),
      title: localize(lesson.title, state.language),
      summary: localize(lesson.summary, state.language),
      level: lesson.level,
      minutes: lessonMinutes(lesson),
      exercises: lessonExercises(lesson).length,
      hasVideo: withVideo.has(lesson.id),
      status: statusOf(state.progress.find((p) => p.activityId === lesson.id)),
    }));
}

/** The lesson to go on with: the one already begun, or the first one not finished. */
const nextOf = (list: readonly LessonSummary[]) =>
  list.find((l) => l.status === 'in-progress') ?? list.find((l) => !isFinished(l.status)) ?? null;

/** The topics that have lessons, in the order of the catalog. */
export const topicsWithLessons = (content: Content): DeckTopic[] =>
  DECK_TOPICS.filter((topic) => content.lessons.some((l) => l.topic === topic));

export function studyToday(
  content: Content,
  state: StudyState,
  person: { profile: Profile; settings: Settings },
  today: IsoDate,
  history: { dueByTopic: Partial<Record<string, number>>; englishThisWeek: number },
): StudyToday {
  const { rhythm, restWeekdays } = person.settings;
  const byTopic = new Map(
    topicsWithLessons(content).map((topic) => [topic, summaries(content, topic, state)]),
  );
  const masteryOf = (topic: DeckTopic) => state.mastery.find((m) => m.topic === topic);
  const standings = [...byTopic].map(([topic, list]): TopicStanding => ({
    topic,
    lessonsLeft: list.filter((l) => !isFinished(l.status)).length,
    begun: list.some((l) => l.status === 'in-progress'),
    mastery: masteryOf(topic)?.level ?? 0,
    dueCards: history.dueByTopic[topic] ?? 0,
    lastPractice: masteryOf(topic)?.lastPractice ?? null,
  }));
  const ranked = rankTopics({
    today,
    rhythm,
    restWeekdays,
    topics: standings,
    priorities: focusFundamentals(computePriorities(person.profile), 3).map((p) => p.id),
    englishThisWeek: history.englishThisWeek,
  });
  const topics = ranked.map(({ topic, reasons }): TopicSummary => {
    const list = byTopic.get(topic) ?? [];
    return {
      topic,
      lessons: list.length,
      done: list.filter((l) => isFinished(l.status)).length,
      next: nextOf(list),
      mastery: masteryOf(topic)?.level ?? 0,
      lastPractice: masteryOf(topic)?.lastPractice ?? null,
      reasons,
    };
  });
  return {
    today,
    restDay: isRestDay({ today, rhythm, restWeekdays }),
    recommended: topics[0]?.topic ?? null,
    topics,
  };
}

export function topicPage(content: Content, topic: DeckTopic, state: StudyState): TopicPage | null {
  const lessons = summaries(content, topic, state);
  if (lessons.length === 0) return null;
  const videos = content.videos
    .filter((v) => v.topic === topic)
    .sort((a, b) => Number(a.lessons.length > 0) - Number(b.lessons.length > 0));
  return {
    topic,
    mastery: state.mastery.find((m) => m.topic === topic)?.level ?? 0,
    lessons,
    videos: videos.map((v) => localize(v, state.language)),
  };
}

export function lessonPage(content: Content, id: string, state: StudyState): LessonPage | null {
  const lesson = content.lessons.find((l) => l.id === id);
  if (!lesson) return null;
  const list = summaries(content, lesson.topic, state);
  const place = list.findIndex((l) => l.id === id);
  // After this one, then back to any that was left behind.
  const next = [...list.slice(place + 1), ...list.slice(0, place)].find(
    (l) => !isFinished(l.status),
  );
  return {
    lesson: localize(lesson, state.language),
    minutes: lessonMinutes(lesson),
    status: list[place]!.status,
    videos: content.videos
      .filter((v) => v.lessons.includes(id))
      .map((v) => localize(v, state.language)),
    next: next ? { id: next.id, title: next.title } : null,
  };
}

/** The lessons the person has begun, finished or skipped. */
function studiedLessons(content: Content, state: StudyState): Lesson[] {
  const touched = new Set(state.progress.map((p) => p.activityId));
  return content.lessons.filter((l) => touched.has(l.id));
}

/**
 * A round of exercises to make it stick. Of one topic, it uses everything the topic
 * has; "mixed" uses only what was studied, so it never asks about a topic the
 * person has not opened.
 */
export function practiceRound(
  content: Content,
  topic: DeckTopic | 'mixed',
  state: StudyState,
  answers: readonly { exerciseId: string; correct: boolean; createdAt: string }[],
  personId: number,
): PracticeRound {
  const studied = new Set(
    studiedLessons(content, state).flatMap((l) => lessonExercises(l).map((e) => e.id)),
  );
  const history = new Map<string, PracticeHistory>();
  for (const answer of answers) {
    history.set(answer.exerciseId, {
      lastCorrect: answer.correct,
      lastAt: answer.createdAt,
      times: (history.get(answer.exerciseId)?.times ?? 0) + 1,
    });
  }
  const bank = content.exercises
    .filter((e) => (topic === 'mixed' ? studied.has(e.id) || history.has(e.id) : e.topic === topic))
    .map((e) => ({ ...e, studied: studied.has(e.id) }));
  // Every answer changes the seed, so the next round is another mix.
  const picked = pickPractice(bank, history, `${personId}-${topic}-${answers.length}`);
  return {
    topic,
    exercises: picked.map(({ studied: _studied, ...exercise }) =>
      localize(exercise, state.language),
    ) as PracticeRound['exercises'],
  };
}
