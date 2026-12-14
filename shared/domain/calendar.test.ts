import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  addYears,
  daysBetween,
  formatDateBR,
  isAppDate,
  isAppMonth,
  isIsoDate,
  isoWeekday,
  lastDayOfMonth,
  localDay,
  startOfIsoWeek,
} from './calendar.ts';

describe('plain date math', () => {
  it('validates real calendar dates', () => {
    expect(isIsoDate('2027-02-28')).toBe(true);
    expect(isIsoDate('2027-02-29')).toBe(false);
    expect(isIsoDate('2028-02-29')).toBe(true);
    expect(isIsoDate('2027-2-1')).toBe(false);
  });

  it('handles years with fewer than 4 digits, like a half-typed date field', () => {
    expect(isIsoDate('0204-08-03')).toBe(true);
    expect(addYears('0204-08-03', 2)).toBe('0206-08-03');
    expect(addDays('0099-12-31', 1)).toBe('0100-01-01');
  });

  it('only accepts app dates between 2000 and 2100', () => {
    expect(isAppDate('2026-08-03')).toBe(true);
    expect(isAppDate('0204-08-03')).toBe(false);
    expect(isAppDate('2101-01-01')).toBe(false);
    expect(isAppMonth('2027-12')).toBe(true);
    expect(isAppMonth('0202-12')).toBe(false);
  });

  it('adds days across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });

  it('clamps when adding months to the end of a month', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2027-07-01', -3)).toBe('2027-04-01');
  });

  it('counts days between dates', () => {
    expect(daysBetween('2026-12-11', '2027-01-01')).toBe(21);
    expect(daysBetween('2027-01-01', '2026-12-31')).toBe(-1);
  });

  it('knows month ends and weekdays', () => {
    expect(lastDayOfMonth('2028-02')).toBe('2028-02-29');
    expect(lastDayOfMonth('2027-12')).toBe('2027-12-31');
    expect(isoWeekday('2026-12-11')).toBe(5); // sexta-feira
    expect(isoWeekday('2026-12-13')).toBe(7); // domingo
    expect(startOfIsoWeek('2026-12-13')).toBe('2026-12-07');
  });
});

describe('localDay (America/Sao_Paulo)', () => {
  // São Paulo is UTC-3 in 2026/2027.
  const at = (iso: string) => new Date(iso);

  it('uses the local calendar date, not UTC', () => {
    expect(localDay(at('2027-03-10T02:59:00Z'))).toBe('2027-03-09'); // 23:59 local
    expect(localDay(at('2027-03-10T03:00:00Z'))).toBe('2027-03-10'); // 00:00 local
  });

  it('keeps late-night study on the previous day with a 3 a.m. rollover', () => {
    expect(localDay(at('2027-03-10T05:59:00Z'), 3)).toBe('2027-03-09'); // 02:59 local
    expect(localDay(at('2027-03-10T06:00:00Z'), 3)).toBe('2027-03-10'); // 03:00 local
    expect(localDay(at('2027-03-10T05:59:00Z'), 0)).toBe('2027-03-10');
  });
});

describe('formatDateBR', () => {
  it('formats with the right precision', () => {
    expect(formatDateBR('2027-06-30')).toBe('30 de junho de 2027');
    expect(formatDateBR('2027-06-30', 'short')).toBe('30/06/2027');
    expect(formatDateBR('2027-06-30', 'month')).toBe('junho de 2027');
    expect(formatDateBR('2027-09-30', 'quarter')).toBe('3º trimestre de 2027');
  });
});
