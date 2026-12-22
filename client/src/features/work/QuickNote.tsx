/**
 * Nota rápida (idea §2 and §7): one tap, or the `n` key in the Modo Trabalho,
 * opens a note that lands in the inbox, to be organized later. It goes first to
 * the queue of this device (queue.ts) and from there to the PC, so closing the
 * dialog, changing the screen or losing the connection never loses it.
 */
import {
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { Button } from '../../components/ui/Button.tsx';
import { Dialog } from '../../components/ui/Dialog.tsx';
import { TextAreaField } from '../../components/ui/Field.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { queryKeys } from '../../lib/api.ts';
import { getActivePerson } from '../../lib/person.ts';
import { isTypingTarget } from '../../app/shortcuts.tsx';
import { firstLine, noteInput } from './hooks.ts';
import { SensitiveHints } from './parts.tsx';
import { enqueueNote, flushQueue, queuedNotes } from './queue.ts';

const QuickNoteContext = createContext<() => void>(() => {});

/** Opens the quick note (for the big button and the tab bar). */
export function useOpenQuickNote(): () => void {
  return useContext(QuickNoteContext);
}

/** The `n` key opens the quick note while `active` (only in the Modo Trabalho). */
export function useQuickNoteShortcut(active: boolean): void {
  const openNote = useEffectEvent(useOpenQuickNote());
  useEffect(() => {
    if (!active) return;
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
  }, [active]);
}

export function QuickNoteProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  /** What was typed stays here if the dialog is closed without saving. */
  const [text, setText] = useState('');
  const [failed, setFailed] = useState(false);
  const [saved, setSaved] = useState<'no' | 'sending' | 'pc' | 'device'>('no');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  function openNote() {
    setSaved('no');
    setFailed(false);
    setOpen(true);
  }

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
    const note = noteInput({ title, body, inbox: true });
    const person = getActivePerson();
    if (person === null || !enqueueNote(person, note)) {
      setFailed(true);
      return;
    }
    setText('');
    setOpen(false);
    setSaved('sending');
    clearTimeout(timer.current);
    void flushQueue().then((sent) => {
      if (sent > 0) void client.invalidateQueries({ queryKey: queryKeys.workNotes });
      setSaved(queuedNotes().some((q) => q.note.id === note.id) ? 'device' : 'pc');
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setSaved('no'), 8000);
    });
  }

  return (
    <QuickNoteContext.Provider value={openNote}>
      {children}
      <div role="status" className="fixed inset-x-3 bottom-24 z-40 flex justify-center lg:bottom-6">
        {saved === 'sending' && (
          <p className="rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-bold">
            {t('Guardando a nota…')}
          </p>
        )}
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
          {failed && (
            <p role="alert" className="text-sm font-bold text-danger">
              {t(
                'Este aparelho não conseguiu guardar a nota. O texto continua aqui: copie-o antes de sair.',
              )}
            </p>
          )}
          <Button
            type="submit"
            variant="primary"
            size="lg"
            icon="inbox"
            className="w-full"
            disabled={text.trim() === ''}
          >
            {t('Guardar na caixa de entrada')}
          </Button>
        </form>
      </Dialog>
    </QuickNoteContext.Provider>
  );
}
