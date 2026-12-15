import { beforeAll, describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { loadContent, type Content } from '../../server/content/load.ts';
import { INTERN_PROFILE, SWITCHER_PROFILE, THEME_PROFILE } from '../../server/test-helpers.ts';
import { addDays } from './calendar.ts';
import {
  computeDeadline,
  generateMilestones,
  planSeasons,
  type Plan,
  type PlanInput,
} from './plan.ts';
import type { Profile } from '../schemas/profile.ts';
import { PORTUGUESE, formatText, type Text } from '../i18n/text.ts';

const pt = (value: Text) => formatText(value, PORTUGUESE);

let content: Content;
beforeAll(async () => {
  content = await loadContent(fileURLToPath(new URL('../../content/', import.meta.url)));
});

const TODAY = '2026-12-11';
const ranges = (plan: Plan) => plan.seasons.map((s) => `${s.id} ${s.start}..${s.end}`);
const intern = (patch: Partial<Profile> = {}): PlanInput => ({
  today: TODAY,
  profile: { ...INTERN_PROFILE, ...patch },
});

function expectContiguous(plan: Plan) {
  for (let i = 1; i < plan.seasons.length; i++) {
    expect(plan.seasons[i]!.start).toBe(addDays(plan.seasons[i - 1]!.end, 1));
  }
  expect(plan.seasons.at(-1)!.end).toBe(plan.deadline.date);
}

describe('computeDeadline', () => {
  it('uses graduation when it comes first in an internship', () => {
    const d = computeDeadline(INTERN_PROFILE, TODAY);
    expect(d).toEqual({
      date: '2027-12-31',
      reason: 'graduation',
      graduationDate: '2027-12-31',
      internshipLimit: '2028-07-31',
      targetDate: null,
    });
  });

  it('uses the 2-year internship limit when it comes first', () => {
    const d = computeDeadline(
      { ...INTERN_PROFILE, graduationMonth: '2028-06', internshipStart: '2026-03-10' },
      TODAY,
    );
    expect(d.reason).toBe('internship-limit');
    expect(d.date).toBe('2028-03-09');
  });

  it('lets an intern choose an earlier target', () => {
    const d = computeDeadline({ ...INTERN_PROFILE, targetDate: '2027-09-30' }, TODAY);
    expect(d).toMatchObject({ date: '2027-09-30', reason: 'target' });
  });

  it('uses the target date outside an internship, even with a graduation', () => {
    const d = computeDeadline(
      { ...SWITCHER_PROFILE, graduationMonth: '2028-12', targetDate: '2027-09-30' },
      TODAY,
    );
    expect(d).toMatchObject({ date: '2027-09-30', reason: 'target', internshipLimit: null });
  });

  it('falls back to graduation, then to 12 months from today', () => {
    expect(
      computeDeadline({ ...SWITCHER_PROFILE, targetDate: null, graduationMonth: '2028-06' }, TODAY),
    ).toMatchObject({ date: '2028-06-30', reason: 'graduation' });
    expect(computeDeadline(THEME_PROFILE, TODAY)).toMatchObject({
      date: '2027-12-10',
      reason: 'default',
    });
  });

  it('ignores half-typed dates instead of crashing', () => {
    const d = computeDeadline(
      { ...INTERN_PROFILE, internshipStart: '0204-08-03', graduationMonth: '0202-1' },
      TODAY,
    );
    expect(d.reason).toBe('default');
  });
});

describe('planSeasons for an intern (the career report calendar)', () => {
  it('follows the report calendar for a Dec/2027 graduation', () => {
    const plan = planSeasons(content.seasons, intern());
    expect(ranges(plan)).toEqual([
      's0 2026-12-11..2026-12-31',
      's1 2027-01-01..2027-03-31',
      's2 2027-04-01..2027-06-30',
      's3 2027-07-01..2027-09-30',
      's4 2027-10-01..2027-12-31',
    ]);
    expect(plan.notes).toEqual([]);
    expectContiguous(plan);
  });

  it('moves Seasons 3 and 4 about 6 months forward for a mid-2028 graduation', () => {
    const plan = planSeasons(content.seasons, intern({ graduationMonth: '2028-06' }));
    expect(ranges(plan)).toEqual([
      's0 2026-12-11..2026-12-31',
      's1 2027-01-01..2027-03-31',
      's2 2027-04-01..2027-06-30',
      'bridge 2027-07-01..2027-12-31',
      's3 2028-01-01..2028-03-31',
      's4 2028-04-01..2028-06-30',
    ]);
    expect(plan.notes.map((n) => n.code)).toEqual(['bridge', 'shifted']);
    expect(plan.seasons.find((s) => s.id === 'bridge')!.origin).toBe('app-suggestion');
    expectContiguous(plan);
  });

  it('never goes past the 2-year internship limit', () => {
    const plan = planSeasons(
      content.seasons,
      intern({ graduationMonth: '2028-06', internshipStart: '2026-03-10' }),
    );
    expect(plan.deadline.reason).toBe('internship-limit');
    expect(plan.seasons.at(-1)!.end).toBe('2028-03-09');
    expect(ranges(plan).slice(-3)).toEqual([
      'bridge 2027-07-01..2027-09-09',
      's3 2027-09-10..2027-12-09',
      's4 2027-12-10..2028-03-09',
    ]);
    expectContiguous(plan);
  });

  it('merges a short gap into Season 3 instead of creating a bridge', () => {
    const plan = planSeasons(content.seasons, intern({ graduationMonth: '2028-01' }));
    expect(plan.seasons.some((s) => s.id === 'bridge')).toBe(false);
    expect(ranges(plan).slice(-2)).toEqual([
      's3 2027-07-01..2027-10-31',
      's4 2027-11-01..2028-01-31',
    ]);
    expectContiguous(plan);
  });

  it('compresses the seasons when the deadline is before the end of 2027', () => {
    const plan = planSeasons(content.seasons, intern({ graduationMonth: '2027-06' }));
    expect(plan.notes.map((n) => n.code)).toEqual(['compressed']);
    expect(plan.seasons.map((s) => s.id)).toEqual(['s0', 's1', 's2', 's3', 's4']);
    expectContiguous(plan);
  });

  it('gives a late start at least one week of pre-production', () => {
    const plan = planSeasons(content.seasons, { ...intern(), today: '2027-01-10' });
    expect(ranges(plan).slice(0, 2)).toEqual([
      's0 2027-01-10..2027-01-16',
      's1 2027-01-17..2027-03-31',
    ]);
    expect(plan.notes.map((n) => n.code)).toEqual(['late-start']);
  });

  it('refuses to invent a plan when the deadline is too close', () => {
    const plan = planSeasons(content.seasons, intern({ graduationMonth: '2027-01' }));
    expect(plan.notes.map((n) => n.code)).toEqual(['deadline-passed']);
    expect(plan.seasons.map((s) => s.id)).toEqual(['s0']);
  });

  it('adapts the season texts to the internship', () => {
    const plan = planSeasons(content.seasons, intern());
    const s0 = plan.seasons.find((s) => s.id === 's0')!;
    const s1 = plan.seasons.find((s) => s.id === 's1')!;
    const s4 = plan.seasons.find((s) => s.id === 's4')!;
    expect(s0.careerFocus).toContain(
      'Preparar a conversa com o gestor sobre os critérios de efetivação',
    );
    expect(s0.careerFocus).toContain('GitHub Student Developer Pack');
    expect(s1.technicalFocus).toContain('LFS101 (Linux)');
    expect(pt(s1.personalFocus[0]!)).toMatch(/^Seus fundamentos prioritários: .*Redes/);
    expect(s4).toMatchObject({ title: 'Efetivação', origin: 'report' });
  });

  it('is deterministic', () => {
    expect(planSeasons(content.seasons, intern())).toEqual(planSeasons(content.seasons, intern()));
  });
});

describe('planSeasons for other situations', () => {
  it('plans a career change up to the chosen date, without internship content', () => {
    const plan = planSeasons(content.seasons, { today: TODAY, profile: SWITCHER_PROFILE });
    expect(plan.deadline).toMatchObject({ date: '2027-09-30', reason: 'target' });
    expect(plan.notes.map((n) => n.code)).toEqual(['compressed']);
    expectContiguous(plan);

    const all = plan.seasons.flatMap((s) => [...s.technicalFocus, ...s.careerFocus]).join(' ');
    expect(all).not.toMatch(/gestor|efetivação|Student Pack|relatório semestral/i);
    expect(all).toContain('Candidaturas para a primeira vaga');
    expect(plan.seasons.at(-1)!.title).toBe('Transição');
    expect(plan.priorities[0]!.id).toBe('sql');
  });

  it('spreads the seasons evenly for someone who starts later', () => {
    const plan = planSeasons(content.seasons, {
      today: '2028-03-10',
      profile: { ...SWITCHER_PROFILE, targetDate: '2029-03-31' },
    });
    expect(plan.notes.map((n) => n.code)).toEqual(['proportional']);
    expect(plan.seasons[0]).toMatchObject({ start: '2028-03-10', end: '2028-03-16' });
    expectContiguous(plan);
  });

  it('works for a theme outside the catalog', () => {
    const plan = planSeasons(content.seasons, { today: TODAY, profile: THEME_PROFILE });
    // 12 months from Dec/2026 fit the report calendar, so only the catalog note shows up.
    expect(plan.notes.map((n) => n.code)).toEqual(['no-catalog']);
    expect(pt(plan.notes[0]!.text)).toContain('Para design de interfaces');
    expect(plan.priorities).toEqual([]);
    for (const season of plan.seasons) expect(season.technicalFocus).toEqual([]);
    const s1 = plan.seasons.find((s) => s.id === 's1')!;
    expect(s1.personalFocus.map(pt)).toContain('Fundamentos de design de interfaces');
    expect(plan.seasons.at(-1)!.title).toBe('Projeto final');
    expectContiguous(plan);
  });
});

describe('generateMilestones', () => {
  const ids = (input: PlanInput) =>
    generateMilestones(content.milestoneRules, input, planSeasons(content.seasons, input)).map(
      (m) => m.id,
    );

  it('dates every milestone of an intern from the rules and the profile', () => {
    const input = intern();
    const plan = planSeasons(content.seasons, input);
    const byId = Object.fromEntries(
      generateMilestones(content.milestoneRules, input, plan).map((m) => [m.id, m]),
    );

    expect(byId['conversa-criterios']!.date).toBe('2027-01-31');
    expect(byId['relatorio-semestral-1']!.date).toBe('2027-02-01');
    expect(byId['relatorio-semestral-2']!.date).toBe('2027-08-01');
    expect(byId['relatorio-semestral-3']).toBeUndefined(); // after the deadline
    expect(byId['recesso']!.date).toBe('2027-08-01');
    expect(byId['cs50-prazo']!.date).toBe('2027-06-30');
    expect(byId['decisao-trilha']!.date).toBe('2027-06-30');
    expect(byId['conversa-efetivacao']!.date).toBe('2027-09-30');
    expect(byId['formatura']!).toMatchObject({ date: '2027-12-31', reportStatus: 'profile' });
    expect(byId['limite-estagio']!.date).toBe('2028-07-31');
    expect(byId['meta']).toBeUndefined();
  });

  it('keeps the report caveats: Plan B is marked as an estimate', () => {
    const input = intern();
    const plan = planSeasons(content.seasons, input);
    const planB = generateMilestones(content.milestoneRules, input, plan).find(
      (m) => m.id === 'plano-b',
    )!;
    expect(planB.date).toBe('2027-08-31');
    expect(planB.isEstimate).toBe(true);
    expect(planB.caveat).toMatch(/estimativa/);
  });

  it('numbers semiannual reports from the internship start and skips old ones', () => {
    const early = intern({ internshipStart: '2025-12-15', graduationMonth: '2027-06' });
    const plan = planSeasons(content.seasons, early);
    const reports = generateMilestones(content.milestoneRules, early, plan).filter(
      (m) => m.ruleId === 'relatorio-semestral',
    );
    // 2026-06-15 is older than 30 days, so the list starts at the 2nd report.
    expect(reports.map((r) => `${r.id} ${r.date}`)).toEqual([
      'relatorio-semestral-2 2026-12-15',
      'relatorio-semestral-3 2027-06-15',
    ]);
  });

  it('gives each situation only the milestones that apply to it', () => {
    const switcher = ids({ today: TODAY, profile: SWITCHER_PROFILE });
    expect(switcher).toEqual(
      expect.arrayContaining(['candidaturas', 'cs50-prazo', 'decisao-trilha', 'meta']),
    );
    expect(switcher.some((id) => /estagio|semestral|efetivacao|criterios|plano-b/.test(id))).toBe(
      false,
    );

    const theme = ids({ today: TODAY, profile: THEME_PROFILE });
    expect(theme).toEqual(['revisao-do-plano']);
  });

  it('drops dated milestones that are already in the past for a later start', () => {
    const later = ids({
      today: '2028-03-10',
      profile: { ...SWITCHER_PROFILE, targetDate: '2029-03-31' },
    });
    expect(later).not.toContain('cs50-prazo');
    expect(later).not.toContain('hacktoberfest');
    expect(later).toContain('meta');
  });

  it('returns milestones sorted by date', () => {
    const input = intern();
    const plan = planSeasons(content.seasons, input);
    const dates = generateMilestones(content.milestoneRules, input, plan).map((m) => m.date);
    expect(dates).toEqual([...dates].sort());
  });
});
