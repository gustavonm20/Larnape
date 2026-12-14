import { beforeAll, describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { loadContent, type Content } from '../../server/content/load.ts';
import { addDays } from './calendar.ts';
import {
  computeDeadline,
  generateMilestones,
  planSeasons,
  type Plan,
  type PlanInput,
} from './plan.ts';

let content: Content;
beforeAll(async () => {
  content = await loadContent(fileURLToPath(new URL('../../content/', import.meta.url)));
});

const ranges = (plan: Plan) => plan.seasons.map((s) => `${s.id} ${s.start}..${s.end}`);

function expectContiguous(plan: Plan) {
  for (let i = 1; i < plan.seasons.length; i++) {
    expect(plan.seasons[i]!.start).toBe(addDays(plan.seasons[i - 1]!.end, 1));
  }
  expect(plan.seasons.at(-1)!.end).toBe(plan.deadline.date);
}

describe('computeDeadline', () => {
  it('uses graduation when it comes first', () => {
    const d = computeDeadline({ graduationMonth: '2027-12', internshipStart: '2026-08-01' });
    expect(d).toEqual({
      date: '2027-12-31',
      reason: 'graduation',
      graduationDate: '2027-12-31',
      internshipLimit: '2028-07-31',
    });
  });

  it('uses the 2-year internship limit when it comes first', () => {
    const d = computeDeadline({ graduationMonth: '2028-06', internshipStart: '2026-03-10' });
    expect(d.reason).toBe('internship-limit');
    expect(d.date).toBe('2028-03-09');
  });
});

describe('planSeasons', () => {
  const base: PlanInput = {
    today: '2026-12-11',
    graduationMonth: '2027-12',
    internshipStart: '2026-08-01',
  };

  it('follows the report calendar for a Dec/2027 graduation', () => {
    const plan = planSeasons(content.seasons, base);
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
    const plan = planSeasons(content.seasons, { ...base, graduationMonth: '2028-06' });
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
    const plan = planSeasons(content.seasons, {
      ...base,
      graduationMonth: '2028-06',
      internshipStart: '2026-03-10',
    });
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
    const plan = planSeasons(content.seasons, { ...base, graduationMonth: '2028-01' });
    expect(plan.seasons.some((s) => s.id === 'bridge')).toBe(false);
    expect(ranges(plan).slice(-2)).toEqual([
      's3 2027-07-01..2027-10-31',
      's4 2027-11-01..2028-01-31',
    ]);
    expectContiguous(plan);
  });

  it('compresses the seasons when the deadline is before the end of 2027', () => {
    const plan = planSeasons(content.seasons, { ...base, graduationMonth: '2027-06' });
    expect(plan.notes.map((n) => n.code)).toEqual(['compressed']);
    expect(plan.seasons.map((s) => s.id)).toEqual(['s0', 's1', 's2', 's3', 's4']);
    expectContiguous(plan);
  });

  it('gives a late start at least one week of pre-production', () => {
    const plan = planSeasons(content.seasons, { ...base, today: '2027-01-10' });
    expect(ranges(plan).slice(0, 2)).toEqual([
      's0 2027-01-10..2027-01-16',
      's1 2027-01-17..2027-03-31',
    ]);
    expect(plan.notes.map((n) => n.code)).toEqual(['late-start']);
  });

  it('refuses to invent a plan when the deadline is too close', () => {
    const plan = planSeasons(content.seasons, { ...base, graduationMonth: '2027-01' });
    expect(plan.notes.map((n) => n.code)).toEqual(['deadline-passed']);
    expect(plan.seasons.map((s) => s.id)).toEqual(['s0']);
  });

  it('is deterministic', () => {
    expect(planSeasons(content.seasons, base)).toEqual(planSeasons(content.seasons, base));
  });
});

describe('generateMilestones', () => {
  const input: PlanInput = {
    today: '2026-12-11',
    graduationMonth: '2027-12',
    internshipStart: '2026-08-01',
  };

  it('dates every milestone from the rules and the profile', () => {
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
    expect(byId['conversa-efetivacao']!.date).toBe('2027-09-30');
    expect(byId['formatura']!.date).toBe('2027-12-31');
    expect(byId['limite-estagio']!.date).toBe('2028-07-31');
  });

  it('keeps the report caveats: Plan B is marked as an estimate', () => {
    const plan = planSeasons(content.seasons, input);
    const planB = generateMilestones(content.milestoneRules, input, plan).find(
      (m) => m.id === 'plano-b',
    )!;
    expect(planB.date).toBe('2027-08-31');
    expect(planB.isEstimate).toBe(true);
    expect(planB.caveat).toMatch(/estimativa/);
  });

  it('numbers semiannual reports from the internship start and skips old ones', () => {
    const early: PlanInput = {
      ...input,
      internshipStart: '2025-12-15',
      graduationMonth: '2027-06',
    };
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

  it('returns milestones sorted by date', () => {
    const plan = planSeasons(content.seasons, input);
    const dates = generateMilestones(content.milestoneRules, input, plan).map((m) => m.date);
    expect(dates).toEqual([...dates].sort());
  });
});
