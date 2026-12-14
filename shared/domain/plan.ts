/**
 * "Seu roteiro": turns the profile into real dates.
 *
 * Rules (career report + briefing):
 * - The deadline to be hired is whichever comes first: graduation or the 2-year
 *   internship limit (Lei 11.788/2008).
 * - Default plan: Season 0 in Dec/2026, then one season per quarter of 2027.
 * - If the deadline is later than Dec/2027 (graduation in mid-2028), Seasons 3
 *   and 4 move forward and end at the deadline. The gap after Season 2 becomes a
 *   "bridge" season, marked as a suggestion by the app.
 * - If the deadline is earlier, the four seasons are compressed to fit.
 *
 * Everything here is pure: same input, same output. `today` is always passed in.
 */
import {
  addDays,
  addMonths,
  addYears,
  daysBetween,
  lastDayOfMonth,
  maxDate,
  type DatePrecision,
  type IsoDate,
  type IsoMonth,
} from './calendar.ts';
import type { MilestoneKind, MilestoneRule, SeasonId, SeasonMeta } from '../schemas/content.ts';
import type { ReportStatus } from '../schemas/common.ts';

export interface PlanInput {
  today: IsoDate;
  graduationMonth: IsoMonth;
  internshipStart: IsoDate;
}

export interface Deadline {
  date: IsoDate;
  reason: 'graduation' | 'internship-limit';
  graduationDate: IsoDate;
  internshipLimit: IsoDate;
}

export interface PlannedSeason extends SeasonMeta {
  start: IsoDate;
  end: IsoDate;
}

export type PlanNoteCode = 'compressed' | 'shifted' | 'bridge' | 'late-start' | 'deadline-passed';

export interface PlanNote {
  code: PlanNoteCode;
  message: string;
}

export interface Plan {
  deadline: Deadline;
  seasons: PlannedSeason[];
  notes: PlanNote[];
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
/** If Season 1 can only start after this date, the quarters are dropped and the plan is compressed. */
const LATEST_QUARTER_START: IsoDate = '2027-03-01';
/** A gap this short is merged into Season 3 instead of becoming a bridge season. */
const MAX_GAP_WITHOUT_BRIDGE = 31;

export function computeDeadline(
  input: Pick<PlanInput, 'graduationMonth' | 'internshipStart'>,
): Deadline {
  const graduationDate = lastDayOfMonth(input.graduationMonth);
  // Two full years: an internship that starts on 2026-08-01 ends on 2028-07-31.
  const internshipLimit = addDays(addYears(input.internshipStart, 2), -1);
  const reason = graduationDate <= internshipLimit ? 'graduation' : 'internship-limit';
  return {
    date: reason === 'graduation' ? graduationDate : internshipLimit,
    reason,
    graduationDate,
    internshipLimit,
  };
}

function metaFor(meta: readonly SeasonMeta[], id: SeasonId): SeasonMeta {
  const found = meta.find((s) => s.id === id);
  if (!found) throw new Error(`Season "${id}" is missing from content/temporadas.yaml`);
  return found;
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

export function planSeasons(meta: readonly SeasonMeta[], input: PlanInput): Plan {
  const deadline = computeDeadline(input);
  const notes: PlanNote[] = [];
  const season = (id: SeasonId, start: IsoDate, end: IsoDate): PlannedSeason => ({
    ...metaFor(meta, id),
    start,
    end,
  });

  // Season 0 (pre-production) runs until the end of Dec/2026, or at least one week.
  const s0End = maxDate(addDays(PLAN_START, -1), addDays(input.today, MIN_SEASON_0_DAYS - 1));
  if (s0End > addDays(PLAN_START, -1)) {
    notes.push({
      code: 'late-start',
      message:
        'Você começou depois de dezembro de 2026: a Pré-produção ganhou uma semana e a Temporada 1 começa logo depois.',
    });
  }
  const s1Start = addDays(s0End, 1);
  const seasons: PlannedSeason[] = [season('s0', input.today, s0End)];

  if (deadline.date < addDays(s1Start, 4 * 14)) {
    notes.push({
      code: 'deadline-passed',
      message:
        'O prazo de efetivação está perto demais para montar as quatro temporadas. Revise a data de formatura e o início do estágio.',
    });
    return { deadline, seasons, notes };
  }

  // The report's quarters only make sense if Season 1 starts by early March.
  const quartersFit = s1Start <= LATEST_QUARTER_START;

  if (deadline.date > PLAN_END && quartersFit) {
    // Graduation in mid-2028 (or later): Seasons 3 and 4 end at the deadline.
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
        message:
          'Entre a Temporada 2 e a 3 há um intervalo de aprofundamento. Ele é uma sugestão do app, não do relatório.',
      });
    } else if (gapDays > 0) {
      s3Start = gapStart;
    }
    seasons.push(season('s3', s3Start, addDays(s4Start, -1)), season('s4', s4Start, deadline.date));
    notes.push({
      code: 'shifted',
      message:
        'Seu prazo passa de dezembro de 2027, então as Temporadas 3 e 4 foram para perto dele, como o relatório sugere para quem se forma em meados de 2028.',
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
    notes.push({
      code: 'compressed',
      message:
        'Seu prazo é mais curto que o calendário do relatório, então as quatro temporadas foram comprimidas para caber nele.',
    });
  }

  return { deadline, seasons, notes };
}

function ordinal(n: number): string {
  return `${n}º`;
}

/** Expands the milestone rules from content/marcos.yaml into dated milestones. */
export function generateMilestones(
  rules: readonly MilestoneRule[],
  input: PlanInput,
  plan: Plan,
): MilestoneDraft[] {
  const anchors: Record<string, IsoDate | undefined> = {
    'internship-start': input.internshipStart,
    graduation: plan.deadline.graduationDate,
    'internship-limit': plan.deadline.internshipLimit,
    deadline: plan.deadline.date,
    'season-3-end': plan.seasons.find((s) => s.id === 's3')?.end,
  };
  // Recurring milestones older than this are not worth listing.
  const oldest = addDays(input.today, -30);
  const drafts: MilestoneDraft[] = [];

  for (const rule of rules) {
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
      drafts.push({ ...base, id: rule.id, date: rule.rule.date });
      continue;
    }

    const anchor = anchors[rule.rule.anchor];
    if (!anchor) continue;
    const first = addDays(addMonths(anchor, rule.rule.months), rule.rule.days);

    if (!rule.rule.repeatEveryMonths) {
      drafts.push({ ...base, id: rule.id, date: first });
      continue;
    }

    for (let n = 1; ; n++) {
      const date = addMonths(first, rule.rule.repeatEveryMonths * (n - 1));
      if (date > plan.deadline.date) break;
      if (date < oldest) continue;
      drafts.push({
        ...base,
        id: `${rule.id}-${n}`,
        title: `${rule.title} (${ordinal(n)})`,
        date,
      });
    }
  }

  return drafts.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}
