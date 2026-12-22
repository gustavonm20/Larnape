/**
 * Configurações of the active person: appearance and language (saved right
 * away), study routine and profile (each with its own "Salvar"), the JSON backup
 * of the whole Larnape, and removing the person.
 */
import { useRef, useState, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { Button, IconButton } from '../../components/ui/Button.tsx';
import { Callout, Spinner } from '../../components/ui/Card.tsx';
import { ChoiceCards } from '../../components/ui/Choices.tsx';
import { Dialog, Switch } from '../../components/ui/Dialog.tsx';
import { SelectField, TextField } from '../../components/ui/Field.tsx';
import { PageHeader } from '../../components/ui/Strip.tsx';
import { msg, rememberLanguage, useI18n } from '../../i18n/index.tsx';
import {
  api,
  downloadBackup,
  errorMessage,
  useActivePerson,
  useDeviceSelf,
  useImportBackup,
  useSaveProfile,
  useSaveSettings,
  switchPerson,
} from '../../lib/api.ts';
import { usePageTitle } from '../../lib/usePageTitle.ts';
import { DevicesPanel } from '../devices/DevicesPanel.tsx';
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
import {
  STUDY_FOCUSES,
  STUDY_FOCUS_LABELS,
  WEEKDAYS,
  WEEKDAY_LABELS,
  type WeekdayKey,
} from '../../../../shared/domain/catalog.ts';
import { suggestRhythm } from '../../../../shared/domain/personalize.ts';
import {
  LANGUAGES,
  LANGUAGE_NAMES,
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
    <section aria-labelledby={id} className="space-y-6 border-t border-line pt-8">
      <div className="space-y-1">
        <h2 id={id} className="text-2xl">
          {title}
        </h2>
        {description && <p className="max-w-[65ch] text-sm text-muted">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function AppearanceSection({ settings }: { settings: Settings }) {
  const { t } = useI18n();
  const save = useSaveSettings();
  const set = (patch: Partial<Settings>) => save.mutate({ ...settings, ...patch });
  return (
    <Section
      id="aparencia"
      title={t('Idioma e aparência')}
      description={t('Estas opções são salvas na hora.')}
    >
      <ChoiceCards
        legend={t('Idioma do app')}
        hint={t(
          'Muda toda a interface e o conteúdo do Larnape. A trilha de inglês continua a mesma nos dois idiomas.',
        )}
        columns={2}
        value={settings.language}
        onChange={(language) => {
          rememberLanguage(language);
          set({ language });
        }}
        options={LANGUAGES.map((language) => ({
          value: language,
          label: LANGUAGE_NAMES[language],
        }))}
      />
      <ChoiceCards
        legend={t('Tema')}
        columns={3}
        value={settings.theme}
        onChange={(theme) => set({ theme })}
        options={[
          { value: 'dark', label: t('Escuro'), description: t('Azul da noite') },
          { value: 'light', label: t('Claro'), description: t('Claro como o dia') },
          { value: 'system', label: t('Seguir o sistema') },
        ]}
      />
      <ChoiceCards
        legend={t('Tamanho do texto')}
        columns={3}
        value={settings.textSize}
        onChange={(textSize) => set({ textSize })}
        options={TEXT_SIZES.map((size) => ({ value: size, label: t(TEXT_SIZE_LABELS[size]) }))}
      />
      <ChoiceCards
        legend={t('Animações')}
        columns={2}
        value={settings.motion}
        onChange={(motion) => set({ motion })}
        options={[
          {
            value: 'system',
            label: t('Seguir o sistema'),
            description: t('Respeita “reduzir animações”'),
          },
          { value: 'reduced', label: t('Reduzir sempre'), description: t('Só transições curtas') },
        ]}
      />
      <Switch
        label={t('Sons')}
        description={t('Tons curtos e originais para acerto, erro, fim de cena e ofensiva.')}
        checked={settings.sound}
        onCheckedChange={(sound) => set({ sound })}
      />
      {save.isError && (
        <Callout tone="danger" role="alert">
          {errorMessage(save.error, t)}
        </Callout>
      )}
    </Section>
  );
}

const PROFILE_PARTS = [
  [msg('Quem é você'), IdentityFields],
  [msg('Para onde você quer ir'), DirectionFields],
  [msg('Ponto de partida'), StartingPointFields],
  [msg('Do seu jeito'), WayFields],
  [msg('Tempo de estudo'), StudyTimeFields],
] as const;

function ProfileSection({ saved }: { saved: Profile }) {
  const { t } = useI18n();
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
      title={t('Perfil')}
      description={t(
        'As mesmas perguntas do onboarding. Mudar a situação, o objetivo, os interesses ou as datas muda o seu roteiro.',
      )}
    >
      <form
        noValidate
        className="space-y-10"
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
        {PROFILE_PARTS.map(([legend, Part]) => (
          <fieldset key={legend} className="space-y-4">
            <legend className="mb-4 text-lg font-bold">{t(legend)}</legend>
            <Part {...props} />
          </fieldset>
        ))}
        <Switch
          label={t('Recalcular os marcos com os novos dados')}
          description={t('Marcos cuja data você editou à mão continuam como estão.')}
          checked={recalculate}
          onCheckedChange={setRecalculate}
        />
        {save.isSuccess && (
          <Callout tone="success" role="status">
            {recalculate ? t('Perfil salvo e marcos recalculados.') : t('Perfil salvo.')}
          </Callout>
        )}
        {save.isError && (
          <Callout tone="danger" role="alert">
            {errorMessage(save.error, t)}
          </Callout>
        )}
        <Button type="submit" variant="primary" icon="check" disabled={save.isPending}>
          {t('Salvar perfil')}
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
  const { t } = useI18n();
  const update = (index: number, patch: Partial<Settings['examPeriods'][number]>) =>
    onChange(periods.map((p, i) => (i === index ? { ...p, ...patch } : p)));

  return (
    <div className="space-y-3">
      <div>
        <p className="font-bold">{t('Períodos de prova (modo prova)')}</p>
        <p className="text-sm text-muted">
          {t(
            'Nesses dias as metas caem pela metade sem quebrar a ofensiva. Espelha a redução de jornada que a Lei do Estágio prevê em época de provas, quando consta do termo de compromisso.',
          )}
        </p>
      </div>
      {periods.length === 0 && (
        <p className="text-sm text-subtle">{t('Nenhum período cadastrado.')}</p>
      )}
      <ul className="space-y-3">
        {periods.map((period, index) => (
          <li
            key={index}
            className="grid items-end gap-3 rounded-[var(--radius-row)] border border-line bg-sunken p-3 sm:grid-cols-[1fr_1fr_1.5fr_auto]"
          >
            <TextField
              label={t('Início')}
              type="date"
              value={period.start}
              onChange={(e) => update(index, { start: e.target.value })}
            />
            <TextField
              label={t('Fim')}
              type="date"
              value={period.end}
              onChange={(e) => update(index, { end: e.target.value })}
            />
            <TextField
              label={t('Nome')}
              optional
              placeholder={t('Ex.: provas do 1º bimestre')}
              value={period.label}
              maxLength={60}
              onChange={(e) => update(index, { label: e.target.value })}
            />
            <IconButton
              icon="trash"
              label={t('Remover o período {n}', { n: index + 1 })}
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
        {t('Adicionar período')}
      </Button>
    </div>
  );
}

/** The study part of the settings, without the options saved right away by AppearanceSection. */
function studyKeyOf(settings: Settings): string {
  return JSON.stringify({
    ...settings,
    theme: null,
    motion: null,
    sound: null,
    textSize: null,
    language: null,
  });
}

function StudySection({ current, profile }: { current: Settings; profile: Profile }) {
  const { t } = useI18n();
  const save = useSaveSettings();
  const [draft, setDraft] = useState(current);
  // Follows the saved values when they change (after saving or importing a
  // backup), but not when only the appearance or the language changed.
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
      title={t('Rotina de estudo')}
      description={t('Ritmo da semana, sessão desplugada, folgas, modo prova e virada do dia.')}
    >
      <form
        noValidate
        className="space-y-8"
        onSubmit={(event) => {
          event.preventDefault();
          // Appearance and language may have changed meanwhile, so they come from the saved settings.
          const next: Settings = {
            ...draft,
            theme: current.theme,
            motion: current.motion,
            sound: current.sound,
            textSize: current.textSize,
            language: current.language,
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
          <legend className="font-bold">{t('Ritmo semanal')}</legend>
          <p className="text-sm text-muted">
            {t(
              'O Diretor usa o ritmo para escolher o episódio do dia. O inglês aparece em pelo menos 3 episódios por semana, qualquer que seja o ritmo.',
            )}
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {WEEKDAYS.map((day) => {
              const key = String(day) as WeekdayKey;
              return (
                <SelectField
                  key={day}
                  label={t(WEEKDAY_LABELS[day].long)}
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
                    label: t(STUDY_FOCUS_LABELS[focus]),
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
            {t('Sugerir a partir do meu perfil')}
          </Button>
        </fieldset>

        <ExamPeriodsEditor
          periods={draft.examPeriods}
          onChange={(examPeriods) => onChange({ examPeriods })}
        />

        <Switch
          label={t('Próxima cena automática')}
          description={t(
            'Ao fim de cada cena, a próxima começa depois de uma contagem de 10 s que você pode cancelar.',
          )}
          checked={draft.autoplayNext}
          onCheckedChange={(autoplayNext) => onChange({ autoplayNext })}
        />

        {save.isSuccess && (
          <Callout tone="success" role="status">
            {t('Rotina salva.')}
          </Callout>
        )}
        {save.isError && (
          <Callout tone="danger" role="alert">
            {errorMessage(save.error, t)}
          </Callout>
        )}
        <Button type="submit" variant="primary" icon="check" disabled={save.isPending}>
          {t('Salvar rotina')}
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

/** On the PC, the paired phones; on a phone, which one this is. */
function PhoneSection() {
  const { t } = useI18n();
  const self = useDeviceSelf();
  if (!self.data) return null;
  if (self.data.remote) {
    return (
      <Section
        id="celular"
        title={t('Celular')}
        description={t(
          'Este aparelho está pareado como “{name}”. Para desparear, abra as Configurações no computador.',
          { name: self.data.name ?? '' },
        )}
      >
        {null}
      </Section>
    );
  }
  return (
    <Section
      id="celular"
      title={t('Celular')}
      description={t(
        'Abra este Larnape no seu celular por uma rede privada entre os seus aparelhos. Os dados continuam neste computador, que precisa estar ligado. O passo a passo está em {file}.',
        { file: 'docs/celular.md' },
      )}
    >
      <DevicesPanel />
    </Section>
  );
}

function BackupSection() {
  const { t, date } = useI18n();
  const onPhone = useDeviceSelf().data?.remote ?? false;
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
      setReadError(t('O arquivo "{name}" não é um JSON válido.', { name: file.name }));
    } finally {
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  function exportTo(withWork: boolean) {
    setExportError(null);
    downloadBackup(withWork)
      .then(setExported)
      .catch((error: unknown) => setExportError(errorMessage(error, t)));
  }

  if (onPhone) {
    return (
      <Section
        id="backup"
        title={t('Backup')}
        description={t('O backup é feito e importado no computador, onde os dados ficam.')}
      >
        {null}
      </Section>
    );
  }

  return (
    <Section
      id="backup"
      title={t('Backup')}
      description={t(
        'Tudo fica só neste computador, na pasta data/. O backup é um arquivo JSON com todas as pessoas deste Larnape.',
      )}
    >
      <div className="flex flex-wrap gap-3">
        <Button icon="download" onClick={() => exportTo(true)}>
          {t('Exportar backup')}
        </Button>
        <Button icon="download" onClick={() => exportTo(false)}>
          {t('Exportar sem o modo Trabalho')}
        </Button>
        <Button icon="upload" onClick={() => fileInput.current?.click()}>
          {t('Importar backup…')}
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
          {t('Backup salvo como {name} na pasta de downloads do navegador.', { name: exported })}
        </Callout>
      )}
      {(exportError || readError) && (
        <Callout tone="danger" role="alert">
          {exportError ?? readError}
        </Callout>
      )}
      {importBackup.isSuccess && (
        <Callout tone="success" role="status">
          {t('Backup importado: {rows} linhas em {tables} tabelas.', {
            rows: importBackup.data.rows,
            tables: importBackup.data.tables,
          })}
        </Callout>
      )}
      {importBackup.isError && (
        <Callout tone="danger" role="alert" title={t('Nada foi alterado')}>
          {errorMessage(importBackup.error, t)}
        </Callout>
      )}

      {pending && (
        <Dialog
          open
          onOpenChange={(open) => !open && setPending(null)}
          title={t('Substituir os dados atuais?')}
          description={
            pending.exportedAt
              ? t(
                  'O arquivo {name}, exportado em {date}, vai substituir todos os dados do app, de todas as pessoas. As anotações e os chamados do modo Trabalho só são trocados se o arquivo os tiver. Se algo der errado, nada é alterado.',
                  { name: pending.fileName, date: date(pending.exportedAt.slice(0, 10)) },
                )
              : t(
                  'O arquivo {name} vai substituir todos os dados do app, de todas as pessoas. As anotações e os chamados do modo Trabalho só são trocados se o arquivo os tiver. Se algo der errado, nada é alterado.',
                  { name: pending.fileName },
                )
          }
        >
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setPending(null)}>
              {t('Cancelar')}
            </Button>
            <Button
              variant="primary"
              icon="upload"
              disabled={importBackup.isPending}
              onClick={() =>
                importBackup.mutate(pending.data, { onSettled: () => setPending(null) })
              }
            >
              {t('Substituir meus dados')}
            </Button>
          </div>
        </Dialog>
      )}
    </Section>
  );
}

function RemovePersonSection({ person }: { person: ActivePerson }) {
  const { t } = useI18n();
  const onPhone = useDeviceSelf().data?.remote ?? false;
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

  // Only on the PC, like the backup that could bring the person back.
  if (onPhone) return null;
  return (
    <Section
      id="remover"
      title={t('Remover pessoa')}
      description={t(
        'Apaga {name} deste Larnape: perfil, roteiro, marcos e configurações. As outras pessoas continuam como estão.',
        { name: person.name },
      )}
    >
      <div>
        <Button variant="danger" icon="trash" onClick={() => setConfirming(true)}>
          {t('Remover {name}…', { name: person.name })}
        </Button>
      </div>
      {confirming && (
        <Dialog
          open
          onOpenChange={(open) => !open && setConfirming(false)}
          title={t('Remover {name}?', { name: person.name })}
          description={t(
            'Não dá para desfazer, a não ser importando um backup feito antes. Se quiser guardar uma cópia, exporte o backup primeiro.',
          )}
        >
          {remove.isError && (
            <Callout tone="danger" role="alert">
              {errorMessage(remove.error, t)}
            </Callout>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              {t('Cancelar')}
            </Button>
            <Button
              variant="danger"
              icon="trash"
              disabled={remove.isPending}
              onClick={() => remove.mutate()}
            >
              {t('Remover de vez')}
            </Button>
          </div>
        </Dialog>
      )}
    </Section>
  );
}

export function SettingsPage() {
  usePageTitle('Configurações');
  const { t } = useI18n();
  const person = useActivePerson();
  if (!person) return <Spinner />;
  const { profile, settings } = person;

  return (
    <div className="space-y-12">
      <PageHeader
        title={t('Configurações')}
        lead={t('Tudo o que você respondeu no onboarding pode ser mudado aqui.')}
      />
      <AppearanceSection settings={settings} />
      <StudySection current={settings} profile={profile} />
      <ProfileSection saved={profile} />
      <PhoneSection />
      <BackupSection />
      <RemovePersonSection person={person} />
    </div>
  );
}
