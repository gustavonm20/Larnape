/**
 * Configurações of the active person: appearance (saved right away), profile
 * and study routine (each with its own "Salvar"), the JSON backup of the whole
 * Larnape, and removing the person.
 */
import { useRef, useState, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { Button, IconButton } from '../../components/ui/Button.tsx';
import { Callout, Spinner } from '../../components/ui/Card.tsx';
import { ChoiceCards } from '../../components/ui/Choices.tsx';
import { Dialog, Switch } from '../../components/ui/Dialog.tsx';
import { SelectField, TextField } from '../../components/ui/Field.tsx';
import {
  api,
  downloadBackup,
  errorMessage,
  useActivePerson,
  useImportBackup,
  useSaveProfile,
  useSaveSettings,
} from '../../lib/api.ts';
import { switchPerson } from '../../lib/person.ts';
import { usePageTitle } from '../../lib/usePageTitle.ts';
import { ErrorSummary } from '../profile/ErrorSummary.tsx';
import {
  DirectionFields,
  IdentityFields,
  StartingPointFields,
  StudySettingsFields,
  StudyTimeFields,
  WayFields,
} from '../profile/ProfileFields.tsx';
import { validateProfile, validateSettings, type FieldErrors } from '../profile/validation.ts';
import { formatDateBR } from '../../../../shared/domain/calendar.ts';
import {
  STUDY_FOCUSES,
  STUDY_FOCUS_LABELS,
  WEEKDAYS,
  WEEKDAY_LABELS,
  type WeekdayKey,
} from '../../../../shared/domain/catalog.ts';
import { suggestRhythm } from '../../../../shared/domain/personalize.ts';
import {
  TEXT_SIZES,
  TEXT_SIZE_LABELS,
  type Profile,
  type Settings,
} from '../../../../shared/schemas/profile.ts';
import type { ActivePerson } from '../../../../shared/schemas/api.ts';

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="space-y-5 rounded-lg border border-line bg-surface p-6 shadow-card"
    >
      <div className="space-y-1">
        <h2 id={id} className="text-xl font-bold">
          {title}
        </h2>
        {description && <p className="text-sm text-muted">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function AppearanceSection({ settings }: { settings: Settings }) {
  const save = useSaveSettings();
  const set = (patch: Partial<Settings>) => save.mutate({ ...settings, ...patch });
  return (
    <Section id="aparencia" title="Aparência" description="Estas opções são salvas na hora.">
      <ChoiceCards
        legend="Tema"
        columns={3}
        value={settings.theme}
        onChange={(theme) => set({ theme })}
        options={[
          { value: 'dark', label: 'Escuro', description: 'Sala de cinema' },
          { value: 'light', label: 'Claro', description: 'Papel de roteiro' },
          { value: 'system', label: 'Seguir o Windows' },
        ]}
      />
      <ChoiceCards
        legend="Animações"
        columns={2}
        value={settings.motion}
        onChange={(motion) => set({ motion })}
        options={[
          {
            value: 'system',
            label: 'Seguir o Windows',
            description: 'Respeita “reduzir animações”',
          },
          { value: 'reduced', label: 'Reduzir sempre', description: 'Só transições curtas' },
        ]}
      />
      <ChoiceCards
        legend="Tamanho do texto"
        columns={3}
        value={settings.textSize}
        onChange={(textSize) => set({ textSize })}
        options={TEXT_SIZES.map((size) => ({ value: size, label: TEXT_SIZE_LABELS[size] }))}
      />
      <Switch
        label="Sons"
        description="Tons curtos e originais para acerto, erro, fim de cena e ofensiva."
        checked={settings.sound}
        onCheckedChange={(sound) => set({ sound })}
      />
      {save.isError && (
        <Callout tone="danger" role="alert">
          {errorMessage(save.error)}
        </Callout>
      )}
    </Section>
  );
}

function ProfileSection({ saved }: { saved: Profile }) {
  const save = useSaveProfile();
  const [profile, setProfile] = useState(saved);
  // When the saved profile changes (after saving or importing a backup), the form follows it.
  const savedKey = JSON.stringify(saved);
  const [base, setBase] = useState(savedKey);
  if (base !== savedKey) {
    setBase(savedKey);
    setProfile(saved);
  }
  const [recalculate, setRecalculate] = useState(true);
  const [errors, setErrors] = useState<FieldErrors>({});
  const summaryRef = useRef<HTMLDivElement>(null);
  const onChange = (patch: Partial<Profile>) => {
    setProfile((p) => ({ ...p, ...patch }));
    save.reset();
  };
  const props = { profile, onChange, errors };

  return (
    <Section
      id="perfil"
      title="Perfil"
      description="As mesmas perguntas do onboarding. Mudar a situação, o objetivo, os interesses ou as datas muda o seu roteiro."
    >
      <form
        noValidate
        className="space-y-8"
        onSubmit={(event) => {
          event.preventDefault();
          const found = validateProfile(profile);
          setErrors(found);
          if (Object.keys(found).length > 0) {
            requestAnimationFrame(() => summaryRef.current?.focus());
            return;
          }
          save.mutate({ profile, recalculateMilestones: recalculate });
        }}
      >
        <ErrorSummary ref={summaryRef} errors={errors} />
        {(
          [
            ['Quem é você', IdentityFields],
            ['Para onde você quer ir', DirectionFields],
            ['Ponto de partida', StartingPointFields],
            ['Do seu jeito', WayFields],
            ['Tempo de estudo', StudyTimeFields],
          ] as const
        ).map(([legend, Part]) => (
          <fieldset key={legend} className="space-y-4">
            <legend className="mb-4 font-mono text-sm font-bold text-accent-text uppercase">
              {legend}
            </legend>
            <Part {...props} />
          </fieldset>
        ))}
        <Switch
          label="Recalcular os marcos com os novos dados"
          description="Marcos cuja data você editou à mão continuam como estão."
          checked={recalculate}
          onCheckedChange={setRecalculate}
        />
        {save.isSuccess && (
          <Callout tone="success" role="status">
            Perfil salvo{recalculate ? ' e marcos recalculados' : ''}.
          </Callout>
        )}
        {save.isError && (
          <Callout tone="danger" role="alert">
            {errorMessage(save.error)}
          </Callout>
        )}
        <Button type="submit" variant="primary" icon="check" disabled={save.isPending}>
          Salvar perfil
        </Button>
      </form>
    </Section>
  );
}

function ExamPeriodsEditor({
  periods,
  onChange,
}: {
  periods: Settings['examPeriods'];
  onChange: (periods: Settings['examPeriods']) => void;
}) {
  const update = (index: number, patch: Partial<Settings['examPeriods'][number]>) =>
    onChange(periods.map((p, i) => (i === index ? { ...p, ...patch } : p)));

  return (
    <div className="space-y-3">
      <div>
        <p className="font-bold">Períodos de prova (modo prova)</p>
        <p className="text-sm text-muted">
          Nesses dias as metas caem pela metade sem quebrar a ofensiva. Espelha a redução de jornada
          que a Lei do Estágio prevê em época de provas, quando consta do termo de compromisso.
        </p>
      </div>
      {periods.length === 0 && <p className="text-sm text-subtle">Nenhum período cadastrado.</p>}
      <ul className="space-y-3">
        {periods.map((period, index) => (
          <li
            key={index}
            className="grid items-end gap-3 rounded-md border border-line bg-sunken p-3 sm:grid-cols-[1fr_1fr_1.5fr_auto]"
          >
            <TextField
              label="Início"
              type="date"
              value={period.start}
              onChange={(e) => update(index, { start: e.target.value })}
            />
            <TextField
              label="Fim"
              type="date"
              value={period.end}
              onChange={(e) => update(index, { end: e.target.value })}
            />
            <TextField
              label="Nome"
              optional
              placeholder="Ex.: provas do 1º bimestre"
              value={period.label}
              maxLength={60}
              onChange={(e) => update(index, { label: e.target.value })}
            />
            <IconButton
              icon="trash"
              label={`Remover o período ${index + 1}`}
              onClick={() => onChange(periods.filter((_, i) => i !== index))}
            />
          </li>
        ))}
      </ul>
      <Button
        size="sm"
        icon="plus"
        disabled={periods.length >= 20}
        onClick={() => onChange([...periods, { start: '', end: '', label: '' }])}
      >
        Adicionar período
      </Button>
    </div>
  );
}

/** The study part of the settings, without the appearance options saved by AppearanceSection. */
function studyKeyOf(settings: Settings): string {
  return JSON.stringify({ ...settings, theme: null, motion: null, sound: null });
}

function StudySection({ current, profile }: { current: Settings; profile: Profile }) {
  const save = useSaveSettings();
  const [draft, setDraft] = useState(current);
  // Follows the saved values when they change (after saving or importing a
  // backup), but not when only the theme or the sound changed.
  const savedKey = studyKeyOf(current);
  const [base, setBase] = useState(savedKey);
  if (base !== savedKey) {
    setBase(savedKey);
    setDraft(current);
  }
  const [errors, setErrors] = useState<FieldErrors>({});
  const summaryRef = useRef<HTMLDivElement>(null);
  const onChange = (patch: Partial<Settings>) => {
    setDraft((d) => ({ ...d, ...patch }));
    save.reset();
  };

  return (
    <Section
      id="estudo"
      title="Rotina de estudo"
      description="Ritmo da semana, sessão desplugada, folgas, modo prova e virada do dia."
    >
      <form
        noValidate
        className="space-y-8"
        onSubmit={(event) => {
          event.preventDefault();
          // Appearance may have changed meanwhile, so it comes from the saved settings.
          const next: Settings = {
            ...draft,
            theme: current.theme,
            motion: current.motion,
            sound: current.sound,
          };
          const found = validateSettings(next);
          setErrors(found);
          if (Object.keys(found).length > 0) {
            requestAnimationFrame(() => summaryRef.current?.focus());
            return;
          }
          save.mutate(next);
        }}
      >
        <ErrorSummary ref={summaryRef} errors={errors} />
        <StudySettingsFields settings={draft} onChange={onChange} errors={errors} />

        <fieldset className="space-y-3">
          <legend className="font-bold">Ritmo semanal</legend>
          <p className="text-sm text-muted">
            O Diretor usa o ritmo para escolher o episódio do dia. O inglês aparece em pelo menos 3
            episódios por semana, qualquer que seja o ritmo.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {WEEKDAYS.map((day) => {
              const key = String(day) as WeekdayKey;
              return (
                <SelectField
                  key={day}
                  label={WEEKDAY_LABELS[day].long}
                  value={draft.rhythm[key]}
                  onChange={(e) =>
                    onChange({
                      rhythm: {
                        ...draft.rhythm,
                        [key]: e.target.value as Settings['rhythm'][WeekdayKey],
                      },
                    })
                  }
                  options={STUDY_FOCUSES.map((focus) => ({
                    value: focus,
                    label: STUDY_FOCUS_LABELS[focus],
                  }))}
                />
              );
            })}
          </div>
          <Button
            size="sm"
            icon="sparkle"
            onClick={() => onChange({ rhythm: suggestRhythm(profile, draft) })}
          >
            Sugerir a partir do meu perfil
          </Button>
        </fieldset>

        <ExamPeriodsEditor
          periods={draft.examPeriods}
          onChange={(examPeriods) => onChange({ examPeriods })}
        />

        <Switch
          label="Próximo episódio automático"
          description="Ao fim de um episódio, o próximo começa depois de uma contagem de 10 s que você pode cancelar."
          checked={draft.autoplayNext}
          onCheckedChange={(autoplayNext) => onChange({ autoplayNext })}
        />

        {save.isSuccess && (
          <Callout tone="success" role="status">
            Rotina salva.
          </Callout>
        )}
        {save.isError && (
          <Callout tone="danger" role="alert">
            {errorMessage(save.error)}
          </Callout>
        )}
        <Button type="submit" variant="primary" icon="check" disabled={save.isPending}>
          Salvar rotina
        </Button>
      </form>
    </Section>
  );
}

interface PendingImport {
  fileName: string;
  exportedAt: string | null;
  data: unknown;
}

function readExportedAt(data: unknown): string | null {
  if (typeof data !== 'object' || data === null || !('exportedAt' in data)) return null;
  const value = (data as { exportedAt: unknown }).exportedAt;
  return typeof value === 'string' ? value : null;
}

function BackupSection() {
  const importBackup = useImportBackup();
  const fileInput = useRef<HTMLInputElement>(null);
  const [exported, setExported] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingImport | null>(null);
  const [readError, setReadError] = useState<string | null>(null);

  async function onFile(file: File | undefined) {
    setReadError(null);
    importBackup.reset();
    if (!file) return;
    try {
      const data: unknown = JSON.parse(await file.text());
      setPending({ fileName: file.name, exportedAt: readExportedAt(data), data });
    } catch {
      setReadError(`O arquivo "${file.name}" não é um JSON válido.`);
    } finally {
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  return (
    <Section
      id="backup"
      title="Backup"
      description="Tudo fica só neste computador, na pasta data/. O backup é um arquivo JSON com todas as pessoas deste Larnape."
    >
      <div className="flex flex-wrap gap-3">
        <Button
          icon="download"
          onClick={() => {
            setExportError(null);
            downloadBackup()
              .then(setExported)
              .catch((error: unknown) => setExportError(errorMessage(error)));
          }}
        >
          Exportar backup
        </Button>
        <Button icon="upload" onClick={() => fileInput.current?.click()}>
          Importar backup…
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="hidden"
          aria-hidden
          tabIndex={-1}
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
      </div>
      {exported && (
        <Callout tone="success" role="status">
          Backup salvo como <code className="font-mono">{exported}</code> na pasta de downloads do
          navegador.
        </Callout>
      )}
      {(exportError || readError) && (
        <Callout tone="danger" role="alert">
          {exportError ?? readError}
        </Callout>
      )}
      {importBackup.isSuccess && (
        <Callout tone="success" role="status">
          Backup importado: {importBackup.data.rows} linhas em {importBackup.data.tables} tabelas.
        </Callout>
      )}
      {importBackup.isError && (
        <Callout tone="danger" role="alert" title="Nada foi alterado">
          {errorMessage(importBackup.error)}
        </Callout>
      )}

      {pending && (
        <Dialog
          open
          onOpenChange={(open) => !open && setPending(null)}
          title="Substituir os dados atuais?"
          description={
            <>
              O arquivo <code className="font-mono">{pending.fileName}</code>
              {pending.exportedAt
                ? `, exportado em ${formatDateBR(pending.exportedAt.slice(0, 10))},`
                : ''}{' '}
              vai substituir todos os dados do app, de todas as pessoas: perfis, configurações e
              marcos. Se algo der errado, nada é alterado.
            </>
          }
        >
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setPending(null)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              icon="upload"
              disabled={importBackup.isPending}
              onClick={() =>
                importBackup.mutate(pending.data, { onSettled: () => setPending(null) })
              }
            >
              Substituir meus dados
            </Button>
          </div>
        </Dialog>
      )}
    </Section>
  );
}

function RemovePersonSection({ person }: { person: ActivePerson }) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const remove = useMutation({
    mutationFn: () => api.deletePerson(person.id),
    onSuccess: async () => {
      await switchPerson(client, null);
      await navigate('/pessoas', { replace: true });
    },
  });

  return (
    <Section
      id="remover"
      title="Remover pessoa"
      description={`Apaga ${person.name} deste Larnape: perfil, roteiro, marcos e configurações. As outras pessoas continuam como estão.`}
    >
      <div>
        <Button variant="danger" icon="trash" onClick={() => setConfirming(true)}>
          Remover {person.name}…
        </Button>
      </div>
      {confirming && (
        <Dialog
          open
          onOpenChange={(open) => !open && setConfirming(false)}
          title={`Remover ${person.name}?`}
          description="Não dá para desfazer, a não ser importando um backup feito antes. Se quiser guardar uma cópia, exporte o backup primeiro."
        >
          {remove.isError && (
            <Callout tone="danger" role="alert">
              {errorMessage(remove.error)}
            </Callout>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              icon="trash"
              disabled={remove.isPending}
              onClick={() => remove.mutate()}
            >
              Remover de vez
            </Button>
          </div>
        </Dialog>
      )}
    </Section>
  );
}

export function SettingsPage() {
  usePageTitle('Configurações');
  const person = useActivePerson();
  if (!person) return <Spinner />;
  const { profile, settings } = person;

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="font-mono text-sm text-accent-text">INT. CONFIGURAÇÕES</p>
        <h1 className="text-3xl font-bold">Configurações</h1>
        <p className="text-muted">Tudo o que você respondeu no onboarding pode ser mudado aqui.</p>
      </header>
      <AppearanceSection settings={settings} />
      <StudySection current={settings} profile={profile} />
      <ProfileSection saved={profile} />
      <BackupSection />
      <RemovePersonSection person={person} />
    </div>
  );
}
