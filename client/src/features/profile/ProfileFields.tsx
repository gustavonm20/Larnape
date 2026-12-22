/**
 * The parts of the profile form. The onboarding shows one part per step and
 * Configurações shows them all, so both edit the profile the same way.
 *
 * Each part only asks what applies to the person: the course fields appear for
 * someone who studies, the internship fields for an intern, and so on. Every
 * text is a Portuguese key shown in the person's language.
 */
import type { ChangeEvent } from 'react';
import { Callout } from '../../components/ui/Card.tsx';
import { CheckboxGroup, ChoiceCards, Scale } from '../../components/ui/Choices.tsx';
import { Switch } from '../../components/ui/Dialog.tsx';
import { SelectField, TextAreaField, TextField } from '../../components/ui/Field.tsx';
import { msg, useI18n } from '../../i18n/index.tsx';
import { useAppState } from '../../lib/api.ts';
import type { IsoDate } from '../../../../shared/domain/calendar.ts';
import { FUNDAMENTALS, WEEKDAYS, WEEKDAY_LABELS } from '../../../../shared/domain/catalog.ts';
import { relevanceOf } from '../../../../shared/domain/personalize.ts';
import { computeDeadline, type Deadline } from '../../../../shared/domain/plan.ts';
import {
  AREAS,
  AREA_LABELS,
  EPISODE_MINUTES,
  EXPERIENCE_LABELS,
  EXPERIENCE_LEVELS,
  FORMAL_STUDIES,
  GOALS,
  GOAL_LABELS,
  LEARNING_PREFS,
  LEARNING_PREF_LABELS,
  MAIN_GOALS,
  MAIN_GOAL_LABELS,
  SKILL_LEVELS,
  SKILL_LEVEL_LABELS,
  STUDY_STATUSES,
  STUDY_STATUS_LABELS,
  STUDY_TIMES,
  STUDY_TIME_LABELS,
  SUPPORT_NEEDS,
  SUPPORT_NEED_LABELS,
  WORK_MODELS,
  WORK_MODEL_LABELS,
  WORK_STATUSES,
  WORK_STATUS_LABELS,
  hasTechInterest,
  type Profile,
  type Settings,
  type SkillLevel,
} from '../../../../shared/schemas/profile.ts';
import type { FieldErrors } from './validation.ts';

interface ProfilePartProps {
  profile: Profile;
  onChange: (patch: Partial<Profile>) => void;
  errors: FieldErrors;
}

interface SettingsPartProps {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
  errors: FieldErrors;
}

/** Number inputs keep NaN while empty, so Zod can say "Informe um número." */
const toNumber = (event: ChangeEvent<HTMLInputElement>) =>
  event.target.value === '' ? Number.NaN : Number(event.target.value);
/** For optional numbers: empty means "not informed". */
const toOptionalNumber = (event: ChangeEvent<HTMLInputElement>) =>
  event.target.value === '' ? null : Number(event.target.value);
const showNumber = (value: number | null) =>
  value === null || Number.isNaN(value) ? '' : String(value);
const orNull = (value: string) => (value === '' ? null : value);

function useToday(): IsoDate {
  return useAppState().data?.today ?? new Date().toISOString().slice(0, 10);
}

/** Options from a map of Portuguese labels, translated. */
function useOptions() {
  const { t } = useI18n();
  return {
    labeled: <T extends string | number>(values: readonly T[], labels: Record<T, string>) =>
      values.map((value) => ({ value, label: t(labels[value]) })),
    described: <T extends string>(
      values: readonly T[],
      labels: Record<T, { label: string; description: string }>,
    ) =>
      values.map((value) => ({
        value,
        label: t(labels[value].label),
        description: t(labels[value].description),
      })),
  };
}

export function useWeekdayOptions(long = false) {
  const { t } = useI18n();
  return WEEKDAYS.map((day) => ({
    value: day,
    label: t(long ? WEEKDAY_LABELS[day].long : WEEKDAY_LABELS[day].short),
  }));
}

const DEADLINE_REASON_TEXT: Record<Deadline['reason'], string> = {
  graduation: msg('a sua formatura'),
  'internship-limit': msg('o limite de 2 anos de estágio'),
  target: msg('a data que você escolheu'),
  default: msg('12 meses a partir de hoje, porque não há outra data'),
};

/** Shows which date the plan will aim at, with the person's own dates. */
export function DeadlineCallout({ profile }: { profile: Profile }) {
  const { t, date } = useI18n();
  const today = useToday();
  const deadline = computeDeadline(profile, today);
  return (
    <Callout tone="accent" title={t('O prazo do seu roteiro')} className="sm:col-span-2">
      <p>
        <strong className="text-text">{date(deadline.date)}</strong>:{' '}
        {t(DEADLINE_REASON_TEXT[deadline.reason])}.
      </p>
      {deadline.internshipLimit && (
        <p className="mt-1">
          {t('No estágio vale o que vier primeiro. Limite de 2 anos na mesma empresa: {limit}', {
            limit: date(deadline.internshipLimit),
          })}
          {deadline.graduationDate &&
            t('; formatura: {graduation}', { graduation: date(deadline.graduationDate, 'month') })}
          .{' '}
          {t(
            'Depois de formado não dá para continuar como estagiário (Lei 11.788/2008, citada no relatório).',
          )}
        </p>
      )}
    </Callout>
  );
}

// ---------------------------------------------------------------------------
// Step 1: who you are (studies and work)
// ---------------------------------------------------------------------------

export function IdentityFields({ profile, onChange, errors }: ProfilePartProps) {
  const { t } = useI18n();
  const options = useOptions();
  const formal = FORMAL_STUDIES.includes(profile.studyStatus);
  const bootcamp = profile.studyStatus === 'bootcamp';
  const intern = profile.workStatus === 'internship';
  const employed = profile.workStatus === 'job-tech' || profile.workStatus === 'freelance';
  const otherJob = profile.workStatus === 'job-other';
  const areaOptions = options.labeled(
    AREAS.filter((a) => a !== 'other'),
    AREA_LABELS,
  );

  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <TextField
        label={t('Como você quer ser chamado')}
        className="sm:col-span-2"
        value={profile.displayName}
        onChange={(e) => onChange({ displayName: e.target.value })}
        error={errors.displayName}
        autoComplete="nickname"
        maxLength={60}
      />

      <ChoiceCards
        legend={t('Você estuda hoje?')}
        className="sm:col-span-2"
        value={profile.studyStatus}
        onChange={(studyStatus) => onChange({ studyStatus })}
        options={options.described(STUDY_STATUSES, STUDY_STATUS_LABELS)}
        error={errors.studyStatus}
      />

      {(formal || bootcamp) && (
        <TextField
          label={bootcamp ? t('Nome do curso') : t('Curso')}
          optional={bootcamp}
          className="sm:col-span-2"
          value={profile.course}
          onChange={(e) => onChange({ course: e.target.value })}
          error={errors.course}
          maxLength={80}
        />
      )}
      {formal && (
        <>
          <TextField
            label={t('Semestre ou módulo atual')}
            optional
            type="number"
            inputMode="numeric"
            min={1}
            max={12}
            value={showNumber(profile.semester)}
            onChange={(e) => onChange({ semester: toOptionalNumber(e) })}
            error={errors.semester}
          />
          <TextField
            label={t('Turma')}
            optional
            hint={t('Como aparece na sua instituição.')}
            value={profile.classGroup}
            onChange={(e) => onChange({ classGroup: e.target.value })}
            error={errors.classGroup}
            maxLength={30}
          />
        </>
      )}
      {(formal || bootcamp) && (
        <TextField
          label={formal ? t('Formatura prevista') : t('Fim previsto do curso')}
          optional={bootcamp}
          type="month"
          className="sm:col-span-2"
          hint={t('O mês em que o curso deve terminar.')}
          value={profile.graduationMonth ?? ''}
          onChange={(e) => onChange({ graduationMonth: orNull(e.target.value) })}
          error={errors.graduationMonth}
        />
      )}

      <ChoiceCards
        legend={t('E o trabalho?')}
        className="sm:col-span-2"
        value={profile.workStatus}
        onChange={(workStatus) =>
          onChange({
            workStatus,
            // "Efetivação" only exists in an internship.
            ...(workStatus !== 'internship' && profile.mainGoal === 'get-hired'
              ? { mainGoal: 'first-job' as const }
              : {}),
          })
        }
        options={options.described(WORK_STATUSES, WORK_STATUS_LABELS)}
        error={errors.workStatus}
      />

      {intern && (
        <>
          <TextField
            label={t('Início do estágio')}
            type="date"
            hint={t('Serve para calcular o limite de 2 anos e os relatórios semestrais.')}
            value={profile.internshipStart ?? ''}
            onChange={(e) => onChange({ internshipStart: orNull(e.target.value) })}
            error={errors.internshipStart}
          />
          <TextField
            label={t('Horas de estágio por semana')}
            type="number"
            inputMode="numeric"
            min={1}
            max={30}
            hint={t('No ensino superior, o máximo é 30 h.')}
            value={showNumber(profile.workHoursPerWeek)}
            onChange={(e) => onChange({ workHoursPerWeek: toNumber(e) })}
            error={errors.workHoursPerWeek}
          />
          <DeadlineCallout profile={profile} />
        </>
      )}
      {(employed || otherJob) && (
        <>
          <TextField
            label={t('Cargo ou função')}
            optional
            value={profile.workRole}
            onChange={(e) => onChange({ workRole: e.target.value })}
            error={errors.workRole}
            maxLength={80}
          />
          <TextField
            label={t('Horas de trabalho por semana')}
            optional
            type="number"
            inputMode="numeric"
            min={1}
            max={60}
            hint={t('Ajuda a montar um plano que cabe na sua semana.')}
            value={showNumber(profile.workHoursPerWeek)}
            onChange={(e) => onChange({ workHoursPerWeek: toOptionalNumber(e) })}
            error={errors.workHoursPerWeek}
          />
        </>
      )}
      {(intern || employed) && (
        <>
          <SelectField
            label={intern ? t('Área do estágio') : t('Área em que você trabalha')}
            value={profile.workArea ?? ''}
            onChange={(e) =>
              onChange({ workArea: (orNull(e.target.value) as Profile['workArea']) ?? null })
            }
            options={[{ value: '', label: t('Escolha…') }, ...areaOptions]}
            error={errors.workArea}
          />
          <TextField
            label={t('Equipe')}
            optional
            value={profile.workTeam}
            onChange={(e) => onChange({ workTeam: e.target.value })}
            error={errors.workTeam}
            maxLength={80}
          />
          <TextAreaField
            label={intern ? t('O que você faz no estágio') : t('O que você faz no trabalho')}
            optional
            className="sm:col-span-2"
            hint={t('Algumas tarefas do dia a dia. Os exemplos e os Casos vão usar isso.')}
            value={profile.workTasks}
            onChange={(e) => onChange({ workTasks: e.target.value })}
            error={errors.workTasks}
            maxLength={1000}
          />
          <ChoiceCards
            legend={t('Modelo de trabalho')}
            className="sm:col-span-2"
            hint={
              intern
                ? t(
                    'Na pesquisa do CIEE citada no relatório, 83% das empresas acham que estar presente aumenta a chance de efetivação.',
                  )
                : undefined
            }
            columns={3}
            value={profile.workModel ?? ''}
            onChange={(workModel) => onChange({ workModel: workModel || null })}
            options={options.labeled(WORK_MODELS, WORK_MODEL_LABELS)}
            error={errors.workModel}
          />
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 2: where you want to go
// ---------------------------------------------------------------------------

export function DirectionFields({ profile, onChange, errors }: ProfilePartProps) {
  const { t } = useI18n();
  const options = useOptions();
  const intern = profile.workStatus === 'internship';
  const goals = MAIN_GOALS.filter((goal) => goal !== 'get-hired' || intern);
  const targetHint = intern
    ? t('Opcional. Se for antes do prazo do estágio, o roteiro mira nela.')
    : profile.graduationMonth
      ? t('Opcional. Sem data, o roteiro mira na sua formatura.')
      : t('Opcional. Sem data, o Larnape planeja 12 meses e lembra você de revisar.');

  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <ChoiceCards
        legend={t('Seu objetivo principal')}
        className="sm:col-span-2"
        value={profile.mainGoal}
        onChange={(mainGoal) => onChange({ mainGoal })}
        options={options.labeled(goals, MAIN_GOAL_LABELS)}
        error={errors.mainGoal}
      />

      <CheckboxGroup
        legend={t('O que você quer estudar ou seguir')}
        hint={t(
          'Marque quantas áreas quiser. Para um tema fora de tecnologia, marque “Outro tema”.',
        )}
        className="sm:col-span-2"
        values={profile.interests}
        options={options.labeled(AREAS, AREA_LABELS)}
        onChange={(interests) => onChange({ interests })}
        error={errors.interests}
      />
      {profile.interests.includes('other') && (
        <TextField
          label={t('Qual é o seu tema?')}
          className="sm:col-span-2"
          hint={t('Por exemplo: design de interfaces, contabilidade, marketing digital.')}
          value={profile.otherTheme}
          onChange={(e) => onChange({ otherTheme: e.target.value })}
          error={errors.otherTheme}
          maxLength={80}
        />
      )}

      <TextField
        label={intern ? t('Quer chegar antes do prazo?') : t('Até quando você quer chegar lá?')}
        optional
        type="date"
        hint={targetHint}
        value={profile.targetDate ?? ''}
        onChange={(e) => onChange({ targetDate: orNull(e.target.value) })}
        error={errors.targetDate}
      />
      <DeadlineCallout profile={profile} />

      <CheckboxGroup
        legend={t('Também quero')}
        className="sm:col-span-2"
        columns={1}
        values={profile.goals}
        options={options.labeled(GOALS, GOAL_LABELS)}
        onChange={(goals) => onChange({ goals })}
        error={errors.goals}
      />
      <TextAreaField
        label={t('Observações')}
        optional
        className="sm:col-span-2"
        hint={t('Qualquer coisa que o plano deva levar em conta.')}
        value={profile.goalsNote}
        onChange={(e) => onChange({ goalsNote: e.target.value })}
        error={errors.goalsNote}
        maxLength={1000}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 3: where you start from
// ---------------------------------------------------------------------------

const ENGLISH_SKILLS: ReadonlyArray<{ key: keyof Profile['english']; label: string }> = [
  { key: 'reading', label: msg('Leitura (documentação, artigos)') },
  { key: 'listening', label: msg('Compreensão oral (vídeos, reuniões)') },
  { key: 'speaking', label: msg('Fala') },
  { key: 'writing', label: msg('Escrita (commits, PRs, e-mails)') },
];

function SkillSelect({
  profile,
  onChange,
  id,
  label,
}: Pick<ProfilePartProps, 'profile' | 'onChange'> & {
  id: (typeof FUNDAMENTALS)[number]['id'];
  label: string;
}) {
  const { t } = useI18n();
  const value = profile.skills[id];
  return (
    <SelectField
      label={t(label)}
      value={value === undefined ? '' : String(value)}
      onChange={(e) => {
        const skills = { ...profile.skills };
        if (e.target.value === '') delete skills[id];
        else skills[id] = Number(e.target.value) as SkillLevel;
        onChange({ skills });
      }}
      options={[
        { value: '', label: t('Não sei dizer') },
        ...SKILL_LEVELS.map((level) => ({
          value: String(level),
          label: t(SKILL_LEVEL_LABELS[level]),
        })),
      ]}
    />
  );
}

export function StartingPointFields({ profile, onChange, errors }: ProfilePartProps) {
  const { t } = useI18n();
  const options = useOptions();
  const tech = hasTechInterest(profile);
  // The fundamentals that matter most for the person's interests come first.
  const ranked = FUNDAMENTALS.map((f, index) => ({
    ...f,
    index,
    relevance: relevanceOf(profile, f.id),
  })).sort((a, b) => b.relevance - a.relevance || a.index - b.index);
  const main = ranked.filter((f) => f.relevance >= 3);
  const others = ranked.filter((f) => f.relevance < 3);

  return (
    <div className="grid gap-6">
      <ChoiceCards
        legend={t('Sua experiência com o que você quer estudar')}
        columns={3}
        value={profile.experience}
        onChange={(experience) => onChange({ experience })}
        options={options.described(EXPERIENCE_LEVELS, EXPERIENCE_LABELS)}
        error={errors.experience}
      />

      {tech ? (
        <div className="space-y-3">
          <div>
            <p className="font-bold">{t('Seu nível em cada fundamento')}</p>
            <p className="text-sm text-muted">
              {t(
                'Opcional. O que você deixar em “Não sei dizer” é estimado pela sua experiência. O nivelamento da Fase 2 vai medir de verdade, com 5 a 8 questões por fundamento.',
              )}
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {main.map((f) => (
              <SkillSelect
                key={f.id}
                id={f.id}
                label={f.label}
                profile={profile}
                onChange={onChange}
              />
            ))}
          </div>
          {others.length > 0 && (
            <details className="rounded-[var(--radius-row)] border border-line p-4">
              <summary className="min-h-11 cursor-pointer py-2.5 font-bold">
                {t('Outros fundamentos ({n})', { n: others.length })}
              </summary>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {others.map((f) => (
                  <SkillSelect
                    key={f.id}
                    id={f.id}
                    label={f.label}
                    profile={profile}
                    onChange={onChange}
                  />
                ))}
              </div>
            </details>
          )}
        </div>
      ) : (
        <Callout tone="info" title={t('Seu tema, suas fontes')}>
          {t(
            'Os 10 fundamentos do Larnape são de tecnologia. Para {theme}, o roteiro organiza o tempo e os marcos, e você define o que estudar em cada temporada.',
            { theme: profile.otherTheme || t('o seu tema') },
          )}
        </Callout>
      )}

      <div className="space-y-4">
        <p className="font-bold">{t('Inglês, de 1 a 5')}</p>
        <Callout tone="info" title={t('Para comparar')}>
          {t(
            'Na ficha do EF EPI citada no relatório, o Brasil tem 513 pontos em leitura, 438 em compreensão oral, 418 em fala e 373 em escrita (dados de dez/2026; o relatório pede para confirmar o rótulo da edição antes de citar).',
          )}
        </Callout>
        {ENGLISH_SKILLS.map((skill) => (
          <Scale
            key={skill.key}
            legend={t(skill.label)}
            minLabel={t('começando')}
            maxLabel={t('com fluência')}
            value={profile.english[skill.key]}
            onChange={(level) => onChange({ english: { ...profile.english, [skill.key]: level } })}
          />
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 4: your way of studying
// ---------------------------------------------------------------------------

export function WayFields({ profile, onChange, errors }: ProfilePartProps) {
  const { t } = useI18n();
  const options = useOptions();
  return (
    <div className="grid gap-6">
      <CheckboxGroup
        legend={t('Como você aprende melhor')}
        hint={t(
          'Marque o que combina com você. Isso ajusta a duração dos episódios e o tipo de cena.',
        )}
        values={profile.learning}
        options={options.described(LEARNING_PREFS, LEARNING_PREF_LABELS)}
        onChange={(learning) => onChange({ learning })}
        error={errors.learning}
      />
      <CheckboxGroup
        legend={t('O que ajuda você a usar o app')}
        hint={t('Muda as configurações na hora. Dá para trocar depois em Configurações.')}
        values={profile.support}
        options={options.described(SUPPORT_NEEDS, SUPPORT_NEED_LABELS)}
        onChange={(support) => onChange({ support })}
        error={errors.support}
      />
      <TextAreaField
        label={t('Algo mais que o app deva saber?')}
        optional
        hint={t(
          'Por exemplo: estudo no ônibus, trabalho em turnos, tenho pouco tempo em época de provas. Fica só neste computador.',
        )}
        value={profile.supportNote}
        onChange={(e) => onChange({ supportNote: e.target.value })}
        error={errors.supportNote}
        maxLength={1000}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Step 5: time
// ---------------------------------------------------------------------------

export function StudyTimeFields({ profile, onChange, errors }: ProfilePartProps) {
  const { t } = useI18n();
  const options = useOptions();
  const weekdays = useWeekdayOptions();
  const intern = profile.workStatus === 'internship';
  return (
    <div className="grid gap-5">
      <TextField
        label={t('Horas de estudo por semana')}
        type="number"
        inputMode="decimal"
        min={1}
        max={40}
        step={0.5}
        className="max-w-xs"
        hint={
          intern
            ? t(
                'Para quem estagia, o relatório sugere 6 a 8 h: 5 blocos de cerca de 40 min nos dias úteis e 1 bloco de 2 a 3 h no fim de semana.',
              )
            : t('Seja realista: poucas horas cumpridas valem mais que muitas planejadas.')
        }
        value={showNumber(profile.studyHoursPerWeek)}
        onChange={(e) => onChange({ studyHoursPerWeek: toNumber(e) })}
        error={errors.studyHoursPerWeek}
      />
      <CheckboxGroup
        legend={t('Dias em que você pode estudar')}
        compact
        values={profile.preferredDays}
        options={weekdays}
        onChange={(preferredDays) => onChange({ preferredDays })}
        error={errors.preferredDays}
      />
      <ChoiceCards
        legend={t('Horário preferido')}
        columns={4}
        value={profile.preferredTime}
        onChange={(preferredTime) => onChange({ preferredTime })}
        options={options.labeled(STUDY_TIMES, STUDY_TIME_LABELS)}
        error={errors.preferredTime}
      />
    </div>
  );
}

/** Study settings that the onboarding asks together with the study time. */
export function StudySettingsFields({ settings, onChange, errors }: SettingsPartProps) {
  const { t } = useI18n();
  const weekdays = useWeekdayOptions();
  const weekdaysLong = useWeekdayOptions(true);
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <ChoiceCards
        legend={t('Duração padrão do episódio')}
        className="sm:col-span-2"
        hint={t('Dá para trocar a cada dia. O Diretor ajusta o tamanho das cenas.')}
        columns={4}
        value={settings.episodeMinutes}
        onChange={(episodeMinutes) => onChange({ episodeMinutes })}
        options={EPISODE_MINUTES.map((minutes) => ({
          value: minutes,
          label: t('{n} min', { n: minutes }),
        }))}
        error={errors.episodeMinutes}
      />
      <SelectField
        label={t('Dia da sessão desplugada')}
        hint={t('Uma vez por semana, sem IA, sem dicas e sem consulta: mede sua evolução real.')}
        value={settings.unpluggedWeekday}
        onChange={(e) =>
          onChange({ unpluggedWeekday: Number(e.target.value) as Settings['unpluggedWeekday'] })
        }
        options={weekdaysLong}
        error={errors.unpluggedWeekday}
      />
      <CheckboxGroup
        legend={t('Folga planejada')}
        hint={t('Até 2 dias por semana que não quebram a ofensiva.')}
        compact
        max={2}
        values={settings.restWeekdays}
        options={weekdays}
        onChange={(restWeekdays) => onChange({ restWeekdays })}
        error={errors.restWeekdays}
      />
      <div className="sm:col-span-2">
        <Switch
          label={t('Estudo tarde da noite')}
          description={t(
            'O dia de estudo só vira às 3 h. Assim, o que você fizer até as 2h59 ainda conta para o dia anterior.',
          )}
          checked={settings.dayRolloverHour === 3}
          onCheckedChange={(late) => onChange({ dayRolloverHour: late ? 3 : 0 })}
        />
      </div>
    </div>
  );
}
