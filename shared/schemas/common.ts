import { z } from 'zod';
import { isAppDate, isAppMonth } from '../domain/calendar.ts';
import { STUDY_FOCUSES } from '../domain/catalog.ts';

/** A date as YYYY-MM-DD between 2000 and 2100 (the screens use date pickers). */
export const isoDateSchema = z.string().refine(isAppDate, {
  message: 'Informe uma data válida, com dia, mês e ano (entre 2000 e 2100).',
});

/** A month as YYYY-MM between 2000 and 2100. */
export const isoMonthSchema = z
  .string()
  .refine(isAppMonth, { message: 'Informe um mês válido, com mês e ano (entre 2000 e 2100).' });

export const weekdaySchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
  z.literal(7),
]);

export const studyFocusSchema = z.enum(STUDY_FOCUSES);

export const rhythmSchema = z.object({
  '1': studyFocusSchema,
  '2': studyFocusSchema,
  '3': studyFocusSchema,
  '4': studyFocusSchema,
  '5': studyFocusSchema,
  '6': studyFocusSchema,
  '7': studyFocusSchema,
});

/** Lowercase words joined by hyphens, used as stable ids in content files. */
export const slugSchema = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, { message: 'Use letras minúsculas, números e hífens.' });

/**
 * Where a piece of information comes from. The first four are how the career
 * report classified it (dados de dez/2026); "profile" is something you told the
 * app, and "suggestion" is the app's own suggestion, not data.
 */
export const reportStatusSchema = z.enum([
  'verified',
  'unverified',
  'uncertain',
  'cited',
  'profile',
  'suggestion',
]);
export type ReportStatus = z.infer<typeof reportStatusSchema>;

export const datePrecisionSchema = z.enum(['day', 'month', 'quarter']);
