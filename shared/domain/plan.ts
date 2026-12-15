/**
 * "Seu roteiro": turns a person's profile into real dates.
 *
 * The deadline:
 * - In an internship, it is whichever comes first: graduation, the 2-year
 *   internship limit (Lei 11.788/2008) or a target date you chose.
 * - Otherwise it is your target date; if you have none, your graduation; and
 *   if you have neither, 12 months from today.
 *
 * The seasons:
 * - The career report's calendar (Season 0 in Dec/2026, one season per quarter of
 *   2027) is used when it fits: you start by early March 2027 and the deadline
 *   is from late 2027 on.
 * - If the deadline is later than Dec/2027, Seasons 3 and 4 move to end at it and
 *   the gap becomes a "bridge" season (a suggestion by the app).
 * - In every other case (a later start, a shorter or longer horizon) the four
 *   seasons are spread evenly between your start and your deadline.
 *
 * Seasons and milestones are filtered and completed for each person (see
 * personalize.ts). Everything here is pure: `today` is always passed in.
 */
import {
  addDays,
  addMonths,
  addYears,
  daysBetween,
  isAppDate,
  isAppMonth,
  lastDayOfMonth,
  maxDate,
  type DatePrecision,
  type IsoDate,
} from './calendar.ts';
import {
  computePriorities,
  matchesWhen,
  personalSeasonFocus,
  type PersonContext,
  type Priority,
} from './personalize.ts';
import type {
  DeadlineReason,
  FocusItem,
  MilestoneKind,
  MilestoneRule,
  SeasonContent,
  SeasonId,
  SeasonMeta,
} from '../schemas/content.ts';
import { text, type Text } from '../i18n/text.ts';
import type { ReportStatus } from '../schemas/common.ts';
import { hasTechInterest, type Profile } from '../schemas/profile.ts';

export interface PlanInput {
  today: IsoDate;
  profile: Profile;
}

export interface Deadline {
  date: IsoDate;
  reason: DeadlineReason;
  graduationDate: IsoDate | null;
  internshipLimit: IsoDate | null;
  targetDate: IsoDate | null;
}

export interface PlannedSeason extends SeasonMeta {
  start: IsoDate;
  end: IsoDate;
}

export type PlanNoteCode =
  | 'compressed'
  | 'proportional'
  | 'shifted'
  | 'bridge'
  | 'late-start'
  | 'deadline-passed'
  | 'no-catalog';

export interface PlanNote {
  code: PlanNoteCode;
  /** In the person's language (see shared/i18n/text.ts). */
  text: Text;
}

export interface Plan {
  deadline: Deadline;
  seasons: PlannedSeason[];
  notes: PlanNote[];
  /** What to study first, most important first (empty for a theme outside tech). */
  priorities: Priority[];
}

export interface MilestoneDraft {
  id: string;
  ruleId: string;
  title: string;
  description: string;
  kind: MilestoneKind;
  date: IsoDate;
  precision: DatePrecision;
  source: string;
  reportStatus: ReportStatus;
  isEstimate: boolean;
  caveat: string | null;
}

/** The report's calendar: Season 1 starts on Jan 1, 2027 and Season 4 ends on Dec 31, 2027. */
export const PLAN_START: IsoDate = '2027-01-01';
export const PLAN_END: IsoDate = '2027-12-31';
const QUARTERS: ReadonlyArray<[IsoDate, IsoDate]> = [
  ['2027-01-01', '2027-03-31'],
  ['2027-04-01', '2027-06-30'],
  ['2027-07-01', '2027-09-30'],
  ['2027-10-01', '2027-12-31'],
];
/** Shortest acceptable Season 0, so a late start still gets a real pre-production week. */
const MIN_SEASON_0_DAYS = 7;
/** If Season 1 can only start after this date, the report's quarters do not fit. */
const LATEST_QUARTER_START: IsoDate = '2027-03-01';
/** A gap this short is merged into Season 3 instead of becoming a bridge season. */
const MAX_GAP_WITHOUT_BRIDGE = 31;
/** Below this many days for Seasons 1 to 4, the plan counts as compressed. */
const SHORT_HORIZON_DAYS = 300;
/** Without a target or a graduation, the plan runs for this many months. */
export const DEFAULT_HORIZON_MONTHS = 12;

type DeadlineInput = Pick<
  Profile,
  'workStatus' | 'graduationMonth' | 'internshipStart' | 'targetDate'
>;

/** Ignores half-typed values (a date field sends "0204-08-03" while the year is typed). */
function validMonth(value: string | null): string | null {
  return value !== null && isAppMonth(value) ? value : null;
}
function validDate(value: string | null): IsoDate | null {
  return value !== null && isAppDate(value) ? value : null;
}

export function computeDeadline(profile: DeadlineInput, today: IsoDate): Deadline {
  const month = validMonth(profile.graduationMonth);
  const graduationDate = month ? lastDayOfMonth(month) : null;
  const start = profile.workStatus === 'internship' ? validDate(profile.internshipStart) : null;
  // Two full years: an internship that starts on 2026-08-01 ends on 2028-07-31.
  const internshipLimit = start ? addDays(addYears(start, 2), -1) : null;
  const targetDate = validDate(profile.targetDate);
  const base = { graduationDate, internshipLimit, targetDate };

  if (internshipLimit) {
    // In order of preference when two dates are equal.
    const candidates: Array<[IsoDate | null, DeadlineReason]> = [
      [graduationDate, 'graduation'],
      [internshipLimit, 'internship-limit'],
      [targetDate, 'target'],
    ];
    let best: [IsoDate, DeadlineReason] = [internshipLimit, 'internship-limit'];
    for (const [date, reason] of candidates) {
      if (date !== null && date < best[0]) best = [date, reason];
      if (date !== null && date === best[0] && reason === 'graduation') best = [date, reason];
    }
    return { ...base, date: best[0], reason: best[1] };
  }
  if (targetDate) return { ...base, date: targetDate, reason: 'target' };
  if (graduationDate) return { ...base, date: graduationDate, reason: 'graduation' };
  return {
    ...base,
    date: addDays(addMonths(today, DEFAULT_HORIZON_MONTHS), -1),
    reason: 'default',
  };
}

/** Splits [start, end] into `parts` contiguous ranges of nearly equal length. */
function splitRange(start: IsoDate, end: IsoDate, parts: number): Array<[IsoDate, IsoDate]> {
  const total = daysBetween(start, end) + 1;
  const ranges: Array<[IsoDate, IsoDate]> = [];
  for (let i = 0; i < parts; i++) {
    const from = addDays(start, Math.round((total * i) / parts));
    const to = addDays(start, Math.round((total * (i + 1)) / parts) - 1);
    ranges.push([from, to]);
  }
  return ranges;
}

function pickLines(items: readonly FocusItem[], context: PersonContext): string[] {
  return items.flatMap((item) =>
    typeof item === 'string' ? [item] : matchesWhen(item.when, context) ? [item.text] : [],
  );
}

/** A season as this person sees it: only the lines that apply, plus lines written for them. */
export function adaptSeason(
  content: SeasonContent,
  context: PersonContext,
  personal: Text[],
): SeasonMeta {
  const variant = content.variants?.find((v) => matchesWhen(v.when, context));
  const tech = hasTechInterest(context.profile);
  return {
    id: content.id,
    number: content.number,
    title: variant?.title ?? content.title,
    // The catalog's technical lines are about tech careers; another theme gets its own lines.
    technicalFocus: tech ? pickLines(content.technicalFocus, context) : [],
    careerFocus: pickLines(content.careerFocus, context),
    personalFocus: personal,
    finale: variant?.finale ?? content.finale,
    origin: variant?.origin ?? content.origin,
  };
}

export function planSeasons(contents: readonly SeasonContent[], input: PlanInput): Plan {
  const { profile, today } = input;
  const deadline = computeDeadline(profile, today);
  const context: PersonContext = { profile, deadlineReason: deadline.reason };
  const priorities = computePriorities(profile);
  const personal = personalSeasonFocus(profile, priorities);
  const notes: PlanNote[] = [];

  const season = (id: SeasonId, start: IsoDate, end: IsoDate): PlannedSeason => {
    const content = contents.find((s) => s.id === id);
    if (!content) throw new Error(`Season "${id}" is missing from content/temporadas.yaml`);
    return { ...adaptSeason(content, context, personal[id]), start, end };
  };

  if (!hasTechInterest(profile)) {
    notes.push({
      code: 'no-catalog',
      text: profile.otherTheme.trim()
        ? text(
            'O catálogo de episódios do Larnape cobre carreiras em tecnologia. Para {theme}, o roteiro organiza o seu tempo, as temporadas e os marcos, e o conteúdo vem de você.',
            { theme: profile.otherTheme.trim() },
          )
        : text(
            'O catálogo de episódios do Larnape cobre carreiras em tecnologia. Para o seu tema, o roteiro organiza o seu tempo, as temporadas e os marcos, e o conteúdo vem de você.',
          ),
    });
  }

  // Season 0 (pre-production) runs until the end of Dec/2026, or at least one week.
  const s0End = maxDate(addDays(PLAN_START, -1), addDays(today, MIN_SEASON_0_DAYS - 1));
  const s1Start = addDays(s0End, 1);
  const seasons: PlannedSeason[] = [season('s0', today, s0End)];

  if (deadline.date < addDays(s1Start, 4 * 14)) {
    notes.push({
      code: 'deadline-passed',
      text: text(
        'O prazo está perto demais para montar as quatro temporadas. Revise as datas do seu perfil ou escolha uma meta mais distante.',
      ),
    });
    return { deadline, seasons, notes, priorities };
  }

  const quartersFit = s1Start <= LATEST_QUARTER_START;
  if (s0End > addDays(PLAN_START, -1) && quartersFit) {
    notes.push({
      code: 'late-start',
      text: text(
        'Você começou depois de dezembro de 2026: a Pré-produção ganhou uma semana e a Temporada 1 começa logo depois.',
      ),
    });
  }

  if (deadline.date > PLAN_END && quartersFit) {
    // Deadline after 2027: Seasons 3 and 4 end at the deadline.
    const s4Start = addMonths(addDays(deadline.date, 1), -3);
    let s3Start = addMonths(s4Start, -3);
    const [s1Default, s2Default] = QUARTERS as [[IsoDate, IsoDate], [IsoDate, IsoDate]];
    seasons.push(season('s1', s1Start, s1Default[1]), season('s2', s2Default[0], s2Default[1]));

    const gapStart = addDays(s2Default[1], 1);
    const gapDays = daysBetween(gapStart, s3Start);
    if (gapDays > MAX_GAP_WITHOUT_BRIDGE) {
      seasons.push(season('bridge', gapStart, addDays(s3Start, -1)));
      notes.push({
        code: 'bridge',
        text: text(
          'Entre a Temporada 2 e a 3 há um intervalo de aprofundamento. Ele é uma sugestão do app, não do relatório.',
        ),
      });
    } else if (gapDays > 0) {
      s3Start = gapStart;
    }
    seasons.push(season('s3', s3Start, addDays(s4Start, -1)), season('s4', s4Start, deadline.date));
    notes.push({
      code: 'shifted',
      text: text(
        deadline.reason === 'graduation'
          ? 'Seu prazo passa de dezembro de 2027, então as Temporadas 3 e 4 foram para perto dele, como o relatório sugere para quem se forma em meados de 2028.'
          : 'Seu prazo passa de dezembro de 2027, então as Temporadas 3 e 4 foram para perto dele.',
      ),
    });
  } else if (deadline.date >= '2027-10-31' && quartersFit) {
    // The report's calendar, with Season 4 ending exactly at the deadline.
    const [q1, q2, q3, q4] = QUARTERS as [
      [IsoDate, IsoDate],
      [IsoDate, IsoDate],
      [IsoDate, IsoDate],
      [IsoDate, IsoDate],
    ];
    seasons.push(
      season('s1', s1Start, q1[1]),
      season('s2', q2[0], q2[1]),
      season('s3', q3[0], q3[1]),
      season('s4', q4[0], deadline.date),
    );
  } else {
    const [r1, r2, r3, r4] = splitRange(s1Start, deadline.date, 4) as [
      [IsoDate, IsoDate],
      [IsoDate, IsoDate],
      [IsoDate, IsoDate],
      [IsoDate, IsoDate],
    ];
    seasons.push(
      season('s1', ...r1),
      season('s2', ...r2),
      season('s3', ...r3),
      season('s4', ...r4),
    );
    const short = daysBetween(s1Start, deadline.date) < SHORT_HORIZON_DAYS;
    notes.push(
      short
        ? {
            code: 'compressed',
            text: text(
              'Seu prazo é mais curto que um ano, então as quatro temporadas foram comprimidas para caber nele.',
            ),
          }
        : {
            code: 'proportional',
            text: text('As quatro temporadas foram distribuídas entre o seu começo e o seu prazo.'),
          },
    );
  }

  return { deadline, seasons, notes, priorities };
}

/** Expands the milestone rules from content/marcos.yaml into dated milestones for this person. */
export function generateMilestones(
  rules: readonly MilestoneRule[],
  input: PlanInput,
  plan: Plan,
): MilestoneDraft[] {
  const { profile, today } = input;
  const context: PersonContext = { profile, deadlineReason: plan.deadline.reason };
  const seasonOf = (id: SeasonId) => plan.seasons.find((s) => s.id === id);
  const anchors: Record<string, IsoDate | null | undefined> = {
    'internship-start': profile.workStatus === 'internship' ? profile.internshipStart : null,
    graduation: plan.deadline.graduationDate,
    'internship-limit': plan.deadline.internshipLimit,
    deadline: plan.deadline.date,
    'season-1-start': seasonOf('s1')?.start,
    'season-2-end': seasonOf('s2')?.end,
    'season-3-end': seasonOf('s3')?.end,
  };
  // Dates older than this are not worth listing for a new plan.
  const oldest = addDays(today, -30);
  const drafts: MilestoneDraft[] = [];

  for (const rule of rules) {
    if (!matchesWhen(rule.when, context)) continue;
    const base = {
      ruleId: rule.id,
      title: rule.title,
      description: rule.description,
      kind: rule.kind,
      precision: rule.rule.precision,
      source: rule.source,
      reportStatus: rule.reportStatus,
      isEstimate: rule.isEstimate,
      caveat: rule.caveat ?? null,
    };

    if (rule.rule.type === 'fixed') {
      if (rule.rule.date >= oldest) drafts.push({ ...base, id: rule.id, date: rule.rule.date });
      continue;
    }

    const anchor = anchors[rule.rule.anchor];
    if (!anchor) continue;
    const first = addDays(addMonths(anchor, rule.rule.months), rule.rule.days);

    if (!rule.rule.repeatEveryMonths) {
      if (first >= oldest) drafts.push({ ...base, id: rule.id, date: first });
      continue;
    }

    for (let n = 1; ; n++) {
      const date = addMonths(first, rule.rule.repeatEveryMonths * (n - 1));
      if (date > plan.deadline.date) break;
      if (date < oldest) continue;
      drafts.push({
        ...base,
        id: `${rule.id}-${n}`,
        // The screen adds the occurrence (1st, 2nd...) from the id, in the person's language.
        date,
      });
    }
  }

  return drafts.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}
