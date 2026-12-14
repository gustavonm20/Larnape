/**
 * The parts of the profile form. The onboarding shows one part per step and
 * Configurações shows them all, so both edit the profile the same way.
 *
 * Each part only asks what applies to the person: the course fields appear for
 * someone who studies, the internship fields for an intern, and so on.
 */
import type { ChangeEvent } from 'react';
import { Callout } from '../../components/ui/Card.tsx';
import { CheckboxGroup, ChoiceCards, Scale } from '../../components/ui/Choices.tsx';
import { Switch } from '../../components/ui/Dialog.tsx';
import { SelectField, TextAreaField, TextField } from '../../components/ui/Field.tsx';
import { useAppState } from '../../lib/api.ts';
import { formatDateBR, type IsoDate } from '../../../../shared/domain/calendar.ts';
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

export const WEEKDAY_OPTIONS = WEEKDAYS.map((day) => ({
  value: day,
  label: WEEKDAY_LABELS[day].short,
}));

const WEEKDAY_LONG_OPTIONS = WEEKDAYS.map((day) => ({
  value: day,
  label: WEEKDAY_LABELS[day].long,
}));

const AREA_OPTIONS = AREAS.filter((a) => a !== 'other').map((area) => ({
  value: area,
  label: AREA_LABELS[area],
}));

function useToday(): IsoDate {
  return useAppState().data?.today ?? new Date().toISOString().slice(0, 10);
}

const DEADLINE_REASON_TEXT: Record<Deadline['reason'], string> = {
  graduation: 'a sua formatura',
  'internship-limit': 'o limite de 2 anos de estágio',
  target: 'a data que você escolheu',
  default: '12 meses a partir de hoje, porque não há outra data',
};

/** Shows which date the plan will aim at, with the person's own dates. */
export function DeadlineCallout({ profile }: { profile: Profile }) {
  const today = useToday();
  const deadline = computeDeadline(profile, today);
  return (
    <Callout tone="accent" title="O prazo do seu roteiro" className="sm:col-span-2">
      <p>
        <strong className="text-text">{formatDateBR(deadline.date)}</strong>:{' '}
        {DEADLINE_REASON_TEXT[deadline.reason]}.
      </p>
      {deadline.internshipLimit && (
        <p className="mt-1">
          No estágio vale o que vier primeiro. Limite de 2 anos na mesma empresa:{' '}
          <strong className="text-text">{formatDateBR(deadline.internshipLimit)}</strong>
          {deadline.graduationDate && (
            <>
              ; formatura:{' '}
              <strong className="text-text">
                {formatDateBR(deadline.graduationDate, 'month')}
              </strong>
            </>
          )}
          . Depois de formado não dá para continuar como estagiário (Lei 11.788/2008, citada no
          relatório).
        </p>
      )}
    </Callout>
  );
}

// ---------------------------------------------------------------------------
// Step 1: who you are (studies and work)
// ---------------------------------------------------------------------------

export function IdentityFields({ profile, onChange, errors }: ProfilePartProps) {
  const formal = FORMAL_STUDIES.includes(profile.studyStatus);
  const bootcamp = profile.studyStatus === 'bootcamp';
  const intern = profile.workStatus === 'internship';
  const employed = profile.workStatus === 'job-tech' || profile.workStatus === 'freelance';
  const otherJob = profile.workStatus === 'job-other';

  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <TextField
        label="Como você quer ser chamado"
        className="sm:col-span-2"
        value={profile.displayName}
        onChange={(e) => onChange({ displayName: e.target.value })}
        error={errors.displayName}
        autoComplete="nickname"
        maxLength={60}
      />

      <ChoiceCards
        legend="Você estuda hoje?"
        className="sm:col-span-2"
        value={profile.studyStatus}
        onChange={(studyStatus) => onChange({ studyStatus })}
        options={STUDY_STATUSES.map((status) => ({
          value: status,
          ...STUDY_STATUS_LABELS[status],
        }))}
        error={errors.studyStatus}
      />

      {(formal || bootcamp) && (
        <TextField
          label={bootcamp ? 'Nome do curso' : 'Curso'}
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
            label="Semestre ou módulo atual"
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
            label="Turma"
            optional
            hint="Como aparece na sua instituição."
            value={profile.classGroup}
            onChange={(e) => onChange({ classGroup: e.target.value })}
            error={errors.classGroup}
            maxLength={30}
          />
        </>
      )}
      {(formal || bootcamp) && (
        <TextField
          label={formal ? 'Formatura prevista' : 'Fim previsto do curso'}
          optional={bootcamp}
          type="month"
          className="sm:col-span-2"
          hint="O mês em que o curso deve terminar."
          value={profile.graduationMonth ?? ''}
          onChange={(e) => onChange({ graduationMonth: orNull(e.target.value) })}
          error={errors.graduationMonth}
        />
      )}

      <ChoiceCards
        legend="E o trabalho?"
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
        options={WORK_STATUSES.map((status) => ({ value: status, ...WORK_STATUS_LABELS[status] }))}
        error={errors.workStatus}
      />

      {intern && (
        <>
          <TextField
            label="Início do estágio"
            type="date"
            hint="Serve para calcular o limite de 2 anos e os relatórios semestrais."
            value={profile.internshipStart ?? ''}
            onChange={(e) => onChange({ internshipStart: orNull(e.target.value) })}
            error={errors.internshipStart}
          />
          <TextField
            label="Horas de estágio por semana"
            type="number"
            inputMode="numeric"
            min={1}
            max={30}
            hint="No ensino superior, o máximo é 30 h."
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
            label="Cargo ou função"
            optional
            value={profile.workRole}
            onChange={(e) => onChange({ workRole: e.target.value })}
            error={errors.workRole}
            maxLength={80}
          />
          <TextField
            label="Horas de trabalho por semana"
            optional
            type="number"
            inputMode="numeric"
            min={1}
            max={60}
            hint="Ajuda a montar um plano que cabe na sua semana."
            value={showNumber(profile.workHoursPerWeek)}
            onChange={(e) => onChange({ workHoursPerWeek: toOptionalNumber(e) })}
            error={errors.workHoursPerWeek}
          />
        </>
      )}
      {(intern || employed) && (
        <>
          <SelectField
            label={intern ? 'Área do estágio' : 'Área em que você trabalha'}
            value={profile.workArea ?? ''}
            onChange={(e) =>
              onChange({ workArea: (orNull(e.target.value) as Profile['workArea']) ?? null })
            }
            options={[{ value: '', label: 'Escolha…' }, ...AREA_OPTIONS]}
            error={errors.workArea}
          />
          <TextField
            label="Equipe"
            optional
            value={profile.workTeam}
            onChange={(e) => onChange({ workTeam: e.target.value })}
            error={errors.workTeam}
            maxLength={80}
          />
          <TextAreaField
            label={intern ? 'O que você faz no estágio' : 'O que você faz no trabalho'}
            optional
            className="sm:col-span-2"
            hint="Algumas tarefas do dia a dia. Os exemplos e os Casos vão usar isso."
            value={profile.workTasks}
            onChange={(e) => onChange({ workTasks: e.target.value })}
            error={errors.workTasks}
            maxLength={1000}
          />
          <ChoiceCards
            legend="Modelo de trabalho"
            className="sm:col-span-2"
            hint={
              intern
                ? 'Na pesquisa do CIEE citada no relatório, 83% das empresas acham que estar presente aumenta a chance de efetivação.'
                : undefined
            }
            columns={3}
            value={profile.workModel ?? ''}
            onChange={(workModel) => onChange({ workModel: workModel || null })}
            options={WORK_MODELS.map((model) => ({
              value: model,
              label: WORK_MODEL_LABELS[model],
            }))}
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
  const intern = profile.workStatus === 'internship';
  const goals = MAIN_GOALS.filter((goal) => goal !== 'get-hired' || intern);
  const targetHint = intern
    ? 'Opcional. Se for antes do prazo do estágio, o roteiro mira nela.'
    : profile.graduationMonth
      ? 'Opcional. Sem data, o roteiro mira na sua formatura.'
      : 'Opcional. Sem data, o Larnape planeja 12 meses e lembra você de revisar.';

  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <ChoiceCards
        legend="Seu objetivo principal"
        className="sm:col-span-2"
        value={profile.mainGoal}
        onChange={(mainGoal) => onChange({ mainGoal })}
        options={goals.map((goal) => ({ value: goal, label: MAIN_GOAL_LABELS[goal] }))}
        error={errors.mainGoal}
      />

      <CheckboxGroup
        legend="O que você quer estudar ou seguir"
        hint="Marque quantas áreas quiser. Para um tema fora de tecnologia, marque “Outro tema”."
        className="sm:col-span-2"
        values={profile.interests}
        options={AREAS.map((area) => ({ value: area, label: AREA_LABELS[area] }))}
        onChange={(interests) => onChange({ interests })}
        error={errors.interests}
      />
      {profile.interests.includes('other') && (
        <TextField
          label="Qual é o seu tema?"
          className="sm:col-span-2"
          hint="Por exemplo: design de interfaces, contabilidade, marketing digital."
          value={profile.otherTheme}
          onChange={(e) => onChange({ otherTheme: e.target.value })}
          error={errors.otherTheme}
          maxLength={80}
        />
      )}

      <TextField
        label={intern ? 'Quer chegar antes do prazo?' : 'Até quando você quer chegar lá?'}
        optional
        type="date"
        hint={targetHint}
        value={profile.targetDate ?? ''}
        onChange={(e) => onChange({ targetDate: orNull(e.target.value) })}
        error={errors.targetDate}
      />
      <DeadlineCallout profile={profile} />

      <CheckboxGroup
        legend="Também quero"
        className="sm:col-span-2"
        columns={1}
        values={profile.goals}
        options={GOALS.map((goal) => ({ value: goal, label: GOAL_LABELS[goal] }))}
        onChange={(goals) => onChange({ goals })}
        error={errors.goals}
      />
      <TextAreaField
        label="Observações"
        optional
        className="sm:col-span-2"
        hint="Qualquer coisa que o plano deva levar em conta."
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
  { key: 'reading', label: 'Leitura (documentação, artigos)' },
  { key: 'listening', label: 'Compreensão oral (vídeos, reuniões)' },
  { key: 'speaking', label: 'Fala' },
  { key: 'writing', label: 'Escrita (commits, PRs, e-mails)' },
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
  const value = profile.skills[id];
  return (
    <SelectField
      label={label}
      value={value === undefined ? '' : String(value)}
      onChange={(e) => {
        const skills = { ...profile.skills };
        if (e.target.value === '') delete skills[id];
        else skills[id] = Number(e.target.value) as SkillLevel;
        onChange({ skills });
      }}
      options={[
        { value: '', label: 'Não sei dizer' },
        ...SKILL_LEVELS.map((level) => ({
          value: String(level),
          label: SKILL_LEVEL_LABELS[level],
        })),
      ]}
    />
  );
}

export function StartingPointFields({ profile, onChange, errors }: ProfilePartProps) {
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
        legend="Sua experiência com o que você quer estudar"
        columns={3}
        value={profile.experience}
        onChange={(experience) => onChange({ experience })}
        options={EXPERIENCE_LEVELS.map((level) => ({ value: level, ...EXPERIENCE_LABELS[level] }))}
        error={errors.experience}
      />

      {tech ? (
        <div className="space-y-3">
          <div>
            <p className="font-bold">Seu nível em cada fundamento</p>
            <p className="text-sm text-muted">
              Opcional. O que você deixar em “Não sei dizer” é estimado pela sua experiência. O
              nivelamento da Fase 2 vai medir de verdade, com 5 a 8 questões por fundamento.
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
            <details className="rounded-md border border-line p-4">
              <summary className="cursor-pointer font-bold">
                Outros fundamentos ({others.length})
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
        <Callout tone="info" title="Seu tema, suas fontes">
          Os 10 fundamentos do Larnape são de tecnologia. Para {profile.otherTheme || 'o seu tema'},
          o roteiro organiza o tempo e os marcos, e você define o que estudar em cada temporada.
        </Callout>
      )}

      <div className="space-y-4">
        <p className="font-bold">Inglês, de 1 a 5</p>
        <Callout tone="info" title="Para comparar">
          Na ficha do EF EPI citada no relatório, o Brasil tem 513 pontos em leitura, 438 em
          compreensão oral, 418 em fala e 373 em escrita (dados de dez/2026; o relatório pede para
          confirmar o rótulo da edição antes de citar).
        </Callout>
        {ENGLISH_SKILLS.map((skill) => (
          <Scale
            key={skill.key}
            legend={skill.label}
            minLabel="começando"
            maxLabel="com fluência"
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
  return (
    <div className="grid gap-6">
      <CheckboxGroup
        legend="Como você aprende melhor"
        hint="Marque o que combina com você. Isso ajusta a duração dos episódios e o tipo de cena."
        values={profile.learning}
        options={LEARNING_PREFS.map((pref) => ({ value: pref, ...LEARNING_PREF_LABELS[pref] }))}
        onChange={(learning) => onChange({ learning })}
        error={errors.learning}
      />
      <CheckboxGroup
        legend="O que ajuda você a usar o app"
        hint="Muda as configurações na hora. Dá para trocar depois em Configurações."
        values={profile.support}
        options={SUPPORT_NEEDS.map((need) => ({ value: need, ...SUPPORT_NEED_LABELS[need] }))}
        onChange={(support) => onChange({ support })}
        error={errors.support}
      />
      <TextAreaField
        label="Algo mais que o app deva saber?"
        optional
        hint="Por exemplo: estudo no ônibus, trabalho em turnos, tenho pouco tempo em época de provas. Fica só neste computador."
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
  const intern = profile.workStatus === 'internship';
  return (
    <div className="grid gap-5">
      <TextField
        label="Horas de estudo por semana"
        type="number"
        inputMode="decimal"
        min={1}
        max={40}
        step={0.5}
        className="max-w-xs"
        hint={
          intern
            ? 'Para quem estagia, o relatório sugere 6 a 8 h: 5 blocos de cerca de 40 min nos dias úteis e 1 bloco de 2 a 3 h no fim de semana.'
            : 'Seja realista: poucas horas cumpridas valem mais que muitas planejadas.'
        }
        value={showNumber(profile.studyHoursPerWeek)}
        onChange={(e) => onChange({ studyHoursPerWeek: toNumber(e) })}
        error={errors.studyHoursPerWeek}
      />
      <CheckboxGroup
        legend="Dias em que você pode estudar"
        compact
        values={profile.preferredDays}
        options={WEEKDAY_OPTIONS}
        onChange={(preferredDays) => onChange({ preferredDays })}
        error={errors.preferredDays}
      />
      <ChoiceCards
        legend="Horário preferido"
        columns={4}
        value={profile.preferredTime}
        onChange={(preferredTime) => onChange({ preferredTime })}
        options={STUDY_TIMES.map((time) => ({ value: time, label: STUDY_TIME_LABELS[time] }))}
        error={errors.preferredTime}
      />
    </div>
  );
}

/** Study settings that the onboarding asks together with the study time. */
export function StudySettingsFields({ settings, onChange, errors }: SettingsPartProps) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <ChoiceCards
        legend="Duração padrão do episódio"
        className="sm:col-span-2"
        hint="Dá para trocar a cada dia. O Diretor ajusta o tamanho das cenas."
        columns={4}
        value={settings.episodeMinutes}
        onChange={(episodeMinutes) => onChange({ episodeMinutes })}
        options={EPISODE_MINUTES.map((minutes) => ({ value: minutes, label: `${minutes} min` }))}
        error={errors.episodeMinutes}
      />
      <SelectField
        label="Dia da sessão desplugada"
        hint="Uma vez por semana, sem IA, sem dicas e sem consulta: mede sua evolução real."
        value={settings.unpluggedWeekday}
        onChange={(e) =>
          onChange({ unpluggedWeekday: Number(e.target.value) as Settings['unpluggedWeekday'] })
        }
        options={WEEKDAY_LONG_OPTIONS}
        error={errors.unpluggedWeekday}
      />
      <CheckboxGroup
        legend="Folga planejada"
        hint="Até 2 dias por semana que não quebram a ofensiva."
        compact
        max={2}
        values={settings.restWeekdays}
        options={WEEKDAY_OPTIONS}
        onChange={(restWeekdays) => onChange({ restWeekdays })}
        error={errors.restWeekdays}
      />
      <div className="sm:col-span-2">
        <Switch
          label="Estudo tarde da noite"
          description="O dia de estudo só vira às 3 h. Assim, o que você fizer até as 2h59 ainda conta para o dia anterior."
          checked={settings.dayRolloverHour === 3}
          onCheckedChange={(late) => onChange({ dayRolloverHour: late ? 3 : 0 })}
        />
      </div>
    </div>
  );
}
