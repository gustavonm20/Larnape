/**
 * Nota rápida (idea §2 and §7): one tap, or the `n` key in the Modo Trabalho,
 * opens a note that lands in the inbox, to be organized later. The note's id is
 * made on this device when the dialog opens, so sending it twice never makes two.
 */
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/ui/Button.tsx';
import { Dialog } from '../../components/ui/Dialog.tsx';
import { TextAreaField } from '../../components/ui/Field.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { errorMessage, isNotPaired, isPcAway } from '../../lib/api.ts';
import { getActivePerson } from '../../lib/person.ts';
import { isTypingTarget } from '../../app/shortcuts.tsx';
import { firstLine, newNoteId, noteInput, useCreateNote } from './hooks.ts';
import { SensitiveHints } from './parts.tsx';
import { enqueueNote } from './queue.ts';

const QuickNoteContext = createContext<() => void>(() => {});

/** Opens the quick note (for the big button and the tab bar). */
export function useOpenQuickNote(): () => void {
  return useContext(QuickNoteContext);
}

export function QuickNoteProvider({
  children,
  shortcut,
}: {
  children: ReactNode;
  /** Whether the `n` key opens it (only in the Modo Trabalho). */
  shortcut: boolean;
}) {
  const { t } = useI18n();
  const create = useCreateNote();
  const [open, setOpen] = useState(false);
  const [id, setId] = useState('');
  const [text, setText] = useState('');
  const [saved, setSaved] = useState<'no' | 'pc' | 'device'>('no');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  function openNote() {
    setId(newNoteId());
    setText('');
    setSaved('no');
    create.reset();
    setOpen(true);
  }

  useEffect(() => {
    if (!shortcut) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'n' || event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      // Another dialog is open: the key belongs to it.
      if (document.querySelector('[role="dialog"]')) return;
      event.preventDefault();
      openNote();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  useEffect(() => () => clearTimeout(timer.current), []);

  // The text field gets the focus as soon as the dialog opens: writing comes first.
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() =>
      document.getElementById('nota-rapida-texto')?.focus(),
    );
    return () => cancelAnimationFrame(frame);
  }, [open]);

  function submit(event?: FormEvent) {
    event?.preventDefault();
    if (text.trim() === '') return;
    const title = firstLine(text).slice(0, 120);
    const lines = text.split('\n');
    const firstIndex = lines.findIndex((l) => l.trim() !== '');
    const rest = lines
      .slice(firstIndex + 1)
      .join('\n')
      .trim();
    // A long first line keeps its whole text in the body.
    const body = firstLine(text).length > 120 ? text.trim() : rest;
    const note = noteInput({ id, title, body, inbox: true });
    const done = (where: 'pc' | 'device') => {
      setOpen(false);
      setSaved(where);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setSaved('no'), 8000);
    };
    create.mutate(note, {
      onSuccess: () => done('pc'),
      onError: (error) => {
        // Without the PC, the note waits here; any other error keeps the text on screen.
        const person = getActivePerson();
        if (!isPcAway(error) && !isNotPaired(error)) return;
        if (person !== null && enqueueNote(person, note)) done('device');
      },
    });
  }

  return (
    <QuickNoteContext.Provider value={openNote}>
      {children}
      <div role="status" className="fixed inset-x-3 bottom-24 z-40 flex justify-center lg:bottom-6">
        {saved === 'device' && (
          <p className="rounded-[var(--radius-card)] border border-line bg-surface px-4 py-3 text-sm font-bold">
            {t('Nota guardada neste aparelho. Ela vai para o computador quando ele responder.')}
          </p>
        )}
        {saved === 'pc' && (
          <p className="flex flex-wrap items-center gap-x-3 rounded-full border border-line bg-surface px-4 py-2 text-sm font-bold">
            {t('Nota guardada na caixa de entrada.')}
            <Link
              to="/trabalho/anotacoes"
              onClick={() => setSaved('no')}
              className="inline-flex min-h-11 items-center"
            >
              {t('Ver')}
            </Link>
          </p>
        )}
      </div>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={t('Nota rápida')}
        description={t('Vai para a caixa de entrada. Organize depois, quando der.')}
      >
        <form onSubmit={submit} className="space-y-4">
          <TextAreaField
            label={t('Anotação')}
            rows={5}
            id="nota-rapida-texto"
            value={text}
            maxLength={20_000}
            hint={t('A primeira linha vira o título. Ctrl + Enter guarda.')}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit();
            }}
          />
          <SensitiveHints text={text} />
          {create.isError && (
            <p role="alert" className="text-sm font-bold text-danger">
              {errorMessage(create.error, t)} {t('O texto continua aqui: tente de novo.')}
            </p>
          )}
          <Button
            type="submit"
            variant="primary"
            size="lg"
            icon="inbox"
            className="w-full"
            disabled={create.isPending || text.trim() === ''}
          >
            {t('Guardar na caixa de entrada')}
          </Button>
        </form>
      </Dialog>
    </QuickNoteContext.Provider>
  );
}
