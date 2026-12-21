/**
 * Modo Trabalho (Phase 2B), the contract between the server and the screens:
 * notes in a tree, with a quick-note inbox and a trash, and tickets with
 * priority by impact × urgency, status and history. See docs/ideias/modo-trabalho.md
 * and docs/adr/0022.
 *
 * Nothing here ever leaves the person's devices: the app writes the text of a
 * ticket for the person to paste into the company's system, and never talks to it.
 */
import { z } from 'zod';

// ---- Notes -----------------------------------------------------------------

/** Notes are created on the device (UUID), so a retried quick note never duplicates. */
export const noteIdSchema = z.uuid();

const title = z.string().trim().max(200);
const body = z.string().max(20_000);
const tags = z.array(z.string().trim().min(1).max(40)).max(12);

export const noteCreateSchema = z.object({
  id: noteIdSchema,
  parentId: noteIdSchema.nullable().default(null),
  title: title.default(''),
  body: body.default(''),
  tags: tags.default([]),
  /** A quick note lands in the inbox, to be organized later. */
  inbox: z.boolean().default(false),
});
export type NoteCreate = z.infer<typeof noteCreateSchema>;

export const notePatchSchema = z
  .object({
    parentId: noteIdSchema.nullable(),
    /** Order among the siblings, from 0. */
    position: z.number().int().min(0).max(100_000),
    title,
    body,
    tags,
    inbox: z.boolean(),
    archived: z.boolean(),
  })
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, { message: 'Nada para mudar.' });
export type NotePatch = z.infer<typeof notePatchSchema>;

export interface WorkNote {
  id: string;
  parentId: string | null;
  position: number;
  title: string;
  body: string;
  tags: string[];
  inbox: boolean;
  archivedAt: string | null;
  /** In the trash since then; gone for good 30 days later. */
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Days a deleted note stays in the trash. */
export const TRASH_DAYS = 30;

// ---- Tickets ---------------------------------------------------------------

/** Service: someone asked for help. Task: your own work. Improvement: something to propose. */
export const TICKET_TYPES = ['service', 'task', 'improvement'] as const;
export type TicketType = (typeof TICKET_TYPES)[number];

export const TICKET_STATUSES = [
  'new',
  'in-progress',
  'waiting-user',
  'waiting-third',
  'resolved',
  'closed',
] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

/** 1 high, 2 medium, 3 low (ITIL). */
export const levelSchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);
export type ImpactLevel = z.infer<typeof levelSchema>;

const text = (max: number) => z.string().trim().max(max);

export const ticketFieldsSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: text(10_000).default(''),
  type: z.enum(TICKET_TYPES).default('service'),
  /** Free text; no personal data beyond what the work needs. */
  requester: text(120).default(''),
  category: text(60).default(''),
  impact: levelSchema.default(2),
  urgency: levelSchema.default(2),
  steps: text(10_000).default(''),
  tried: text(10_000).default(''),
  solution: text(10_000).default(''),
  cause: text(2_000).default(''),
  minutes: z.number().int().min(0).max(100_000).nullable().default(null),
});

/** Where a ticket came from: a note, or a stretch of text selected in it. */
export const ticketSourceSchema = z.object({
  kind: z.literal('note'),
  id: noteIdSchema,
  excerpt: text(4_000).optional(),
});
export type TicketSource = z.infer<typeof ticketSourceSchema>;

export const ticketCreateSchema = ticketFieldsSchema.extend({
  source: ticketSourceSchema.optional(),
});
export type TicketCreate = z.infer<typeof ticketCreateSchema>;

export const ticketPatchSchema = ticketFieldsSchema
  .extend({ status: z.enum(TICKET_STATUSES) })
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, { message: 'Nada para mudar.' });
export type TicketPatch = z.infer<typeof ticketPatchSchema>;

export const ticketCommentSchema = z.object({ text: z.string().trim().min(1).max(4_000) });

export type TicketEventKind = 'created' | 'status' | 'update' | 'comment';

export interface TicketEvent {
  id: number;
  kind: TicketEventKind;
  /** For "status": the old and new status. For "update": the field names changed. */
  from: string | null;
  to: string | null;
  text: string;
  at: string;
}

export interface WorkLink {
  fromKind: 'note' | 'ticket';
  fromId: string;
  toKind: 'note' | 'ticket';
  toId: string;
  excerpt: string;
}

export interface TicketSummary {
  id: number;
  title: string;
  type: TicketType;
  category: string;
  status: TicketStatus;
  /** 1 (critical) to 5 (planned), from impact × urgency. */
  priority: number;
  createdAt: string;
  updatedAt: string;
}

export interface TicketView extends TicketSummary {
  description: string;
  requester: string;
  impact: ImpactLevel;
  urgency: ImpactLevel;
  steps: string;
  tried: string;
  solution: string;
  cause: string;
  minutes: number | null;
  resolvedAt: string | null;
  events: TicketEvent[];
  links: WorkLink[];
}
