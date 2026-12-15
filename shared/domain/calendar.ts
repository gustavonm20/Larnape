/**
 * Calendar helpers.
 *
 * Plain dates are strings in the form YYYY-MM-DD (`IsoDate`). They have no time
 * and no time zone, so the math below uses UTC internally and never depends on
 * the machine's local time zone. Only `localDay` deals with real instants, and
 * it always uses the app time zone (America/Sao_Paulo).
 */

export type IsoDate = string;
/** A month written as YYYY-MM. */
export type IsoMonth = string;
/** ISO weekday: 1 = Monday ... 7 = Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const APP_TIME_ZONE = 'America/Sao_Paulo';

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_MONTH = /^(\d{4})-(\d{2})$/;
const DAY_MS = 86_400_000;

const pad2 = (n: number) => String(n).padStart(2, '0');

/**
 * Date.UTC treats years 0–99 as 1900–1999, so the year is set separately.
 * (A date field sends "0204-08-03" while you are still typing the year.)
 */
function utcMs(year: number, monthIndex: number, day: number): number {
  const d = new Date(0);
  d.setUTCFullYear(year, monthIndex, day);
  return d.getTime();
}

export function isIsoDate(value: string): boolean {
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const check = new Date(utcMs(year, month - 1, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

/** The app only deals with dates in this range; anything else is a typing slip. */
export const MIN_APP_DATE: IsoDate = '2000-01-01';
export const MAX_APP_DATE: IsoDate = '2100-12-31';

/** A real date between 2000 and 2100. Schemas and screens use this, not just the format. */
export function isAppDate(value: string): boolean {
  return isIsoDate(value) && value >= MIN_APP_DATE && value <= MAX_APP_DATE;
}

function toUtcMs(date: IsoDate): number {
  if (!isIsoDate(date)) throw new Error(`Invalid date: ${date}`);
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return utcMs(y, m - 1, d);
}

function fromUtcMs(ms: number): IsoDate {
  const d = new Date(ms);
  const year = String(d.getUTCFullYear()).padStart(4, '0');
  return `${year}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

export function addDays(date: IsoDate, days: number): IsoDate {
  return fromUtcMs(toUtcMs(date) + days * DAY_MS);
}

/** Adds calendar months, clamping to the last day of the month (Jan 31 + 1 month = Feb 28/29). */
export function addMonths(date: IsoDate, months: number): IsoDate {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const target = new Date(utcMs(y, m - 1 + months, 1));
  const lastDay = new Date(
    utcMs(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return fromUtcMs(target.getTime());
}

export function addYears(date: IsoDate, years: number): IsoDate {
  return addMonths(date, years * 12);
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: IsoDate, to: IsoDate): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / DAY_MS);
}

export function minDate(a: IsoDate, b: IsoDate): IsoDate {
  return a <= b ? a : b;
}

export function maxDate(a: IsoDate, b: IsoDate): IsoDate {
  return a >= b ? a : b;
}

export function isIsoMonth(value: string): boolean {
  const match = ISO_MONTH.exec(value);
  return !!match && Number(match[2]) >= 1 && Number(match[2]) <= 12;
}

/** A real month between 2000 and 2100 (see isAppDate). */
export function isAppMonth(value: string): boolean {
  return (
    isIsoMonth(value) && value >= MIN_APP_DATE.slice(0, 7) && value <= MAX_APP_DATE.slice(0, 7)
  );
}

export function lastDayOfMonth(month: IsoMonth): IsoDate {
  if (!isIsoMonth(month)) throw new Error(`Invalid month: ${month}`);
  const [y, m] = month.split('-').map(Number) as [number, number];
  return fromUtcMs(utcMs(y, m, 0));
}

export function isoWeekday(date: IsoDate): Weekday {
  const day = new Date(toUtcMs(date)).getUTCDay(); // 0 = Sunday
  return (day === 0 ? 7 : day) as Weekday;
}

/** Monday of the week that contains `date`. */
export function startOfIsoWeek(date: IsoDate): IsoDate {
  return addDays(date, 1 - isoWeekday(date));
}

const partsFormatters = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = partsFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
    });
    partsFormatters.set(timeZone, formatter);
  }
  return formatter;
}

/**
 * The study day an instant belongs to.
 *
 * With `rolloverHour = 3`, anything before 03:00 local time still counts as the
 * previous day, for people who study late at night.
 */
export function localDay(
  instant: Date,
  rolloverHour: 0 | 3 = 0,
  timeZone: string = APP_TIME_ZONE,
): IsoDate {
  const parts = Object.fromEntries(
    partsFormatter(timeZone)
      .formatToParts(instant)
      .map((p) => [p.type, p.value]),
  );
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  return Number(parts.hour) < rolloverHour ? addDays(date, -1) : date;
}

export type DatePrecision = 'day' | 'month' | 'quarter';

/** Locales for dates. English uses day-month-year (en-GB), so dates read the same way as in Brazil. */
export type DateLocale = 'pt-BR' | 'en';
const INTL_LOCALE: Record<DateLocale, string> = { 'pt-BR': 'pt-BR', en: 'en-GB' };

const formatters = new Map<string, Intl.DateTimeFormat>();
function formatter(locale: DateLocale, kind: 'long' | 'month' | 'short' | 'weekday') {
  const key = `${locale}:${kind}`;
  let found = formatters.get(key);
  if (!found) {
    const options: Intl.DateTimeFormatOptions =
      kind === 'long'
        ? { day: 'numeric', month: 'long', year: 'numeric' }
        : kind === 'month'
          ? { month: 'long', year: 'numeric' }
          : kind === 'short'
            ? { day: '2-digit', month: '2-digit', year: 'numeric' }
            : { weekday: 'long' };
    found = new Intl.DateTimeFormat(INTL_LOCALE[locale], { timeZone: 'UTC', ...options });
    formatters.set(key, found);
  }
  return found;
}

/** Formats a plain date in the given language, respecting how precise the date is. */
export function formatDate(
  date: IsoDate,
  precision: DatePrecision | 'short' = 'day',
  locale: DateLocale = 'pt-BR',
): string {
  const ms = toUtcMs(date);
  switch (precision) {
    case 'short':
      return formatter(locale, 'short').format(ms);
    case 'month':
      return formatter(locale, 'month').format(ms);
    case 'quarter': {
      const [y, m] = date.split('-').map(Number) as [number, number];
      const quarter = Math.ceil(m / 3);
      return locale === 'en' ? `Q${quarter} ${y}` : `${quarter}º trimestre de ${y}`;
    }
    default:
      return formatter(locale, 'long').format(ms);
  }
}

/** The weekday name of a date ("segunda-feira", "Monday"). */
export function formatWeekday(date: IsoDate, locale: DateLocale = 'pt-BR'): string {
  return formatter(locale, 'weekday').format(toUtcMs(date));
}

/** Formats a plain date in Brazilian Portuguese, respecting how precise the date is. */
export function formatDateBR(date: IsoDate, precision: DatePrecision | 'short' = 'day'): string {
  return formatDate(date, precision, 'pt-BR');
}
