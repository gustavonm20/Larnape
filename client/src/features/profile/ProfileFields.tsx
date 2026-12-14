/**
 * The parts of the profile form. The onboarding shows one part per step and
 * Configurações shows them all, so both edit the profile the same way.
 */
import type { ChangeEvent } from 'react';
import { Callout } from '../../components/ui/Card.tsx';
import { CheckboxGroup, ChoiceCards, Scale } from '../../components/ui/Choices.tsx';
import { Switch } from '../../components/ui/Dialog.tsx';
import { SelectField, TextAreaField, TextField } from '../../components/ui/Field.tsx';
import { formatDateBR, isAppDate, isAppMonth } from '../../../../shared/domain/calendar.ts';
import { WEEKDAYS, WEEKDAY_LABELS } from '../../../../shared/domain/catalog.ts';
import { computeDeadline } from '../../../../shared/domain/plan.ts';
import {
  EPISODE_MINUTES,
  GOALS,
  GOAL_LABELS,
  INTERNSHIP_AREAS,
  INTERNSHIP_AREA_LABELS,
  STUDY_TIMES,
  STUDY_TIME_LABELS,
  WORK_MODELS,
  WORK_MODEL_LABELS,
  type Profile,
  type Settings,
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
const showNumber = (value: number) => (Number.isNaN(value) ? '' : String(value));

export const WEEKDAY_OPTIONS = WEEKDAYS.map((day) => ({
  value: day,
  label: WEEKDAY_LABELS[day].short,
}));

const WEEKDAY_LONG_OPTIONS = WEEKDAYS.map((day) => ({
  value: day,
  label: WEEKDAY_LABELS[day].long,
}));

export function AboutFields({ profile, onChange, errors }: ProfilePartProps) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <TextField
        label="Como quer ser chamado"
        optional
        className="sm:col-span-2"
        value={profile.displayName}
        onChange={(e) => onChange({ displayName: e.target.value })}
        error={errors.displayName}
        autoComplete="nickname"
        maxLength={60}
      />
      <TextField
        label="Curso"
        className="sm:col-span-2"
        value={profile.course}
        onChange={(e) => onChange({ course: e.target.value })}
        error={errors.course}
        maxLength={80}
      />
      <TextField
        label="Semestre atual"
        type="number"
        inputMode="numeric"
        min={1}
        max={10}
        value={showNumber(profile.semester)}
        onChange={(e) => onChange({ semester: toNumber(e) })}
        error={errors.semester}
      />
      <TextField
        label="Turma"
        optional
        hint='Como aparece na faculdade, por exemplo "4/MA".'
        value={profile.classGroup}
        onChange={(e) => onChange({ classGroup: e.target.value })}
        error={errors.classGroup}
        maxLength={30}
      />
      <TextField
        label="Formatura prevista"
        type="month"
        className="sm:col-span-2"
        hint="O ADS costuma ter 5 ou 6 semestres. No 4º semestre, a formatura fica entre dez/2027 e meados de 2028."
        value={profile.graduationMonth}
        onChange={(e) => onChange({ graduationMonth: e.target.value })}
        error={errors.graduationMonth}
      />
    </div>
  );
}

/** Shows the rule "whichever comes first" with your own dates. */
function DeadlineInfo({ profile }: { profile: Profile }) {
  // Skips half-typed dates (a date field sends "0204-08-03" while the year is being typed).
  if (!isAppDate(profile.internshipStart) || !isAppMonth(profile.graduationMonth)) return null;
  const deadline = computeDeadline(profile);
  return (
    <Callout tone="accent" title="Seu prazo para a efetivação" className="sm:col-span-2">
      <p>
        Limite de 2 anos de estágio na mesma empresa:{' '}
        <strong className="text-text">{formatDateBR(deadline.internshipLimit)}</strong>. Formatura
        prevista:{' '}
        <strong className="text-text">{formatDateBR(deadline.graduationDate, 'month')}</strong>.
      </p>
      <p className="mt-1">
        Vale o que vier primeiro:{' '}
        <strong className="text-text">
          {deadline.reason === 'graduation' ? 'a formatura' : 'o limite de 2 anos'}, em{' '}
          {formatDateBR(deadline.date)}
        </strong>
        . Depois de formado não dá para continuar como estagiário (Lei 11.788/2008, citada no
        relatório).
      </p>
    </Callout>
  );
}

export function InternshipFields({ profile, onChange, errors }: ProfilePartProps) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <TextField
        label="Início do estágio"
        type="date"
        hint="Serve para calcular o limite de 2 anos e os relatórios semestrais."
        value={profile.internshipStart}
        onChange={(e) => onChange({ internshipStart: e.target.value })}
        error={errors.internshipStart}
      />
      <TextField
        label="Horas de estágio por semana"
        type="number"
        inputMode="numeric"
        min={1}
        max={30}
        hint="No ensino superior, o máximo é 30 h."
        value={showNumber(profile.internshipHoursPerWeek)}
        onChange={(e) => onChange({ internshipHoursPerWeek: toNumber(e) })}
        error={errors.internshipHoursPerWeek}
      />
      <DeadlineInfo profile={profile} />
      <SelectField
        label="Área do estágio"
        value={profile.internshipArea}
        onChange={(e) => onChange({ internshipArea: e.target.value as Profile['internshipArea'] })}
        options={INTERNSHIP_AREAS.map((area) => ({
          value: area,
          label: INTERNSHIP_AREA_LABELS[area],
        }))}
        error={errors.internshipArea}
      />
      <TextField
        label="Equipe"
        optional
        hint='Por exemplo, "Infra".'
        value={profile.internshipTeam}
        onChange={(e) => onChange({ internshipTeam: e.target.value })}
        error={errors.internshipTeam}
        maxLength={80}
      />
      <TextAreaField
        label="O que você faz no estágio"
        optional
        className="sm:col-span-2"
        hint="Algumas tarefas do dia a dia. Os Casos e os exemplos vão usar isso."
        value={profile.internshipTasks}
        onChange={(e) => onChange({ internshipTasks: e.target.value })}
        error={errors.internshipTasks}
        maxLength={1000}
      />
      <ChoiceCards
        legend="Modelo de trabalho"
        className="sm:col-span-2"
        hint="Na pesquisa do CIEE citada no relatório, 83% das empresas acham que estar presente aumenta a chance de efetivação."
        columns={3}
        value={profile.workModel}
        onChange={(workModel) => onChange({ workModel })}
        options={WORK_MODELS.map((model) => ({ value: model, label: WORK_MODEL_LABELS[model] }))}
        error={errors.workModel}
      />
    </div>
  );
}

export function StudyTimeFields({ profile, onChange, errors }: ProfilePartProps) {
  return (
    <div className="grid gap-5">
      <TextField
        label="Horas de estudo por semana"
        type="number"
        inputMode="decimal"
        min={1}
        max={30}
        step={0.5}
        className="max-w-xs"
        hint="O relatório sugere 6 a 8 h: 5 blocos de cerca de 40 min nos dias úteis e 1 bloco de 2 a 3 h no fim de semana."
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

const ENGLISH_SKILLS: ReadonlyArray<{ key: keyof Profile['english']; label: string }> = [
  { key: 'reading', label: 'Leitura (documentação, artigos)' },
  { key: 'listening', label: 'Compreensão oral (vídeos, reuniões)' },
  { key: 'speaking', label: 'Fala' },
  { key: 'writing', label: 'Escrita (commits, PRs, e-mails)' },
];

export function EnglishFields({ profile, onChange }: ProfilePartProps) {
  return (
    <div className="grid gap-6">
      <Callout tone="info" title="Para comparar">
        Na ficha do EF EPI citada no relatório, o Brasil tem 513 pontos em leitura, 438 em
        compreensão oral, 418 em fala e 373 em escrita (dados de dez/2026; o relatório pede para
        confirmar o rótulo da edição antes de citar). Escrever e falar bem em inglês é o diferencial
        mais barato.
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
  );
}

export function GoalsFields({ profile, onChange, errors }: ProfilePartProps) {
  return (
    <div className="grid gap-5">
      <CheckboxGroup
        legend="O que você quer até o fim de 2027"
        hint="A prioridade nº 1 do relatório é transformar o estágio em vaga."
        columns={1}
        values={profile.goals}
        options={GOALS.map((goal) => ({ value: goal, label: GOAL_LABELS[goal] }))}
        onChange={(goals) => onChange({ goals })}
        error={errors.goals}
      />
      <TextAreaField
        label="Observações"
        optional
        hint="Qualquer coisa que o plano deva levar em conta."
        value={profile.goalsNote}
        onChange={(e) => onChange({ goalsNote: e.target.value })}
        error={errors.goalsNote}
        maxLength={1000}
      />
    </div>
  );
}
