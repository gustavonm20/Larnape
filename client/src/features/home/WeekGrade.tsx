/**
 * "Sua grade": the week as the color bars of a test pattern (docs/adr/0017).
 * One bar per day, in the color of the series of that day's focus, with the
 * focus written inside it. Days already studied get a check. A day without
 * study is shown as planned, never as a failure: the grade is a plan, not a
 * report card.
 *
 * This is the one orchestrated moment of the app: the bars rise when Início
 * opens (and stay still with reduced motion).
 */
import { Link } from 'react-router';
import { BAR_FILL } from '../../components/ui/Strip.tsx';
import { Icon } from '../../components/ui/Icon.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { useProgress } from '../../lib/api.ts';
import { cn } from '../../lib/cn.ts';
import { addDays, startOfIsoWeek, type IsoDate } from '../../../../shared/domain/calendar.ts';
import {
  FOCUS_SERIES,
  STUDY_FOCUS_LABELS,
  WEEKDAYS,
  WEEKDAY_LABELS,
  type Rhythm,
  type WeekdayKey,
} from '../../../../shared/domain/catalog.ts';

export function WeekGrade({ rhythm, today }: { rhythm: Rhythm; today: IsoDate }) {
  const { t } = useI18n();
  const progress = useProgress();
  const studied = new Set(
    (progress.data?.daily.recent ?? [])
      .filter((d) => d.kind === 'met' || d.kind === 'shielded')
      .map((d) => d.day),
  );
  const monday = startOfIsoWeek(today);

  return (
    <section aria-labelledby="grade" className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="grade" className="text-xl">
          {t('Sua grade da semana')}
        </h2>
        <Link to="/configuracoes" className="inline-flex min-h-11 items-center text-sm font-bold">
          {t('Mudar o ritmo')}
        </Link>
      </div>

      <ol className="grid grid-cols-7 gap-1.5 sm:gap-2.5" aria-label={t('Ritmo da semana')}>
        {WEEKDAYS.map((weekday, index) => {
          const day = addDays(monday, index);
          const focus = rhythm[String(weekday) as WeekdayKey];
          const rest = focus === 'rest';
          const isToday = day === today;
          const done = studied.has(day);
          const label = t(STUDY_FOCUS_LABELS[focus]);
          return (
            <li
              key={weekday}
              aria-current={isToday ? 'date' : undefined}
              className="flex flex-col items-stretch gap-2"
            >
              <span className="sr-only">
                {t(WEEKDAY_LABELS[weekday].long)}: {label}
                {isToday ? `, ${t('hoje')}` : ''}
                {done ? `, ${t('estudado')}` : ''}
              </span>
              <span
                aria-hidden
                title={label}
                style={{ animationDelay: `${index * 55}ms` }}
                className={cn(
                  'animate-bar relative flex h-40 flex-col items-center justify-between overflow-hidden rounded-[12px] py-2.5 text-ink sm:h-52',
                  BAR_FILL[FOCUS_SERIES[focus] ?? 'plain'],
                  rest &&
                    'bg-[repeating-linear-gradient(135deg,transparent_0_7px,rgb(15_27_51/0.12)_7px_9px)]',
                  isToday && 'ring-2 ring-text ring-offset-[3px] ring-offset-bg',
                )}
              >
                <span className="max-h-full min-h-0 flex-1 overflow-hidden text-xs font-bold whitespace-nowrap text-ellipsis [writing-mode:vertical-rl] rotate-180 sm:text-sm">
                  {label}
                </span>
                {done && (
                  <span className="mt-1.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-bar-plain">
                    <Icon name="check" size={14} />
                  </span>
                )}
              </span>
              <span
                aria-hidden
                className={cn(
                  'text-center text-sm',
                  isToday ? 'font-bold text-text' : 'text-muted',
                )}
              >
                {t(WEEKDAY_LABELS[weekday].short)}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
