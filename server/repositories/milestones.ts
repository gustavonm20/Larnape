import { and, asc, eq } from 'drizzle-orm';
import type { Db } from '../db/database.ts';
import { milestone } from '../db/schema.ts';
import type { MilestoneDraft } from '../../shared/domain/plan.ts';
import type { Milestone, MilestonePatch } from '../../shared/schemas/api.ts';

type Row = typeof milestone.$inferSelect;

function toMilestone(row: Row): Milestone {
  return {
    id: row.id,
    ruleId: row.ruleId,
    title: row.title,
    description: row.description,
    kind: row.kind as Milestone['kind'],
    date: row.date,
    precision: row.precision as Milestone['precision'],
    source: row.source,
    reportStatus: row.reportStatus as Milestone['reportStatus'],
    linkVerified: row.linkVerified,
    isEstimate: row.isEstimate,
    caveat: row.caveat,
    edited: row.edited,
    doneAt: row.doneAt,
    notes: row.notes,
  };
}

const mine = (personId: number) => eq(milestone.personId, personId);

export async function listMilestones(db: Db, personId: number): Promise<Milestone[]> {
  const rows = await db
    .select()
    .from(milestone)
    .where(mine(personId))
    .orderBy(asc(milestone.date), asc(milestone.id));
  return rows.map(toMilestone);
}

/**
 * Brings one person's generated milestones in line with fresh drafts:
 * - new drafts are inserted;
 * - milestones whose date you did not edit get the recalculated date and texts;
 * - generated milestones that no longer apply are removed, unless you edited,
 *   annotated or completed them.
 * Notes and "done" marks are always kept.
 */
export async function syncGeneratedMilestones(
  db: Db,
  personId: number,
  drafts: readonly MilestoneDraft[],
  now: Date,
): Promise<void> {
  const stamp = now.toISOString();
  const existing = new Map(
    (await db.select().from(milestone).where(mine(personId))).map((row) => [row.id, row]),
  );
  const draftIds = new Set(drafts.map((d) => d.id));
  const one = (id: string) => and(mine(personId), eq(milestone.id, id));

  for (const draft of drafts) {
    const generated = {
      ruleId: draft.ruleId,
      title: draft.title,
      description: draft.description,
      kind: draft.kind,
      date: draft.date,
      precision: draft.precision,
      source: draft.source,
      reportStatus: draft.reportStatus,
      isEstimate: draft.isEstimate,
      caveat: draft.caveat,
      updatedAt: stamp,
    };
    const current = existing.get(draft.id);
    if (!current) {
      await db.insert(milestone).values({ personId, id: draft.id, ...generated, createdAt: stamp });
    } else if (!current.edited) {
      await db.update(milestone).set(generated).where(one(draft.id));
    }
  }

  for (const row of existing.values()) {
    const stale = row.ruleId !== null && !draftIds.has(row.id);
    const untouched = !row.edited && row.notes === '' && row.doneAt === null;
    if (stale && untouched) await db.delete(milestone).where(one(row.id));
  }
}

export async function updateMilestone(
  db: Db,
  personId: number,
  id: string,
  patch: MilestonePatch,
  now: Date,
): Promise<Milestone | null> {
  const where = and(mine(personId), eq(milestone.id, id));
  const current = await db.select().from(milestone).where(where).get();
  if (!current) return null;

  const changesDate = patch.date !== undefined || patch.precision !== undefined;
  await db
    .update(milestone)
    .set({
      ...(patch.date !== undefined ? { date: patch.date } : {}),
      ...(patch.precision !== undefined ? { precision: patch.precision } : {}),
      ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
      ...(patch.done !== undefined ? { doneAt: patch.done ? now.toISOString() : null } : {}),
      ...(changesDate ? { edited: true } : {}),
      updatedAt: now.toISOString(),
    })
    .where(where);

  const updated = await db.select().from(milestone).where(where).get();
  return updated ? toMilestone(updated) : null;
}
