/**
 * The "?" shortcut and the dialog that lists every keyboard shortcut.
 * The listener ignores keys typed inside fields, so "?" can still be written.
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Dialog } from '../components/ui/Dialog.tsx';
import { Badge } from '../components/ui/Card.tsx';

interface Shortcut {
  keys: string[];
  action: string;
  /** Phase in which the shortcut starts doing something; undefined = already works. */
  phase?: number;
}

export const SHORTCUTS: readonly Shortcut[] = [
  { keys: ['?'], action: 'Mostrar esta lista de atalhos' },
  { keys: ['Tab', 'Shift + Tab'], action: 'Ir para o próximo controle ou voltar' },
  { keys: ['Setas'], action: 'Trocar a opção marcada num grupo de escolhas' },
  { keys: ['Esc'], action: 'Fechar um diálogo' },
  { keys: ['1', '2', '3', '4'], action: 'Escolher uma alternativa num exercício', phase: 2 },
  { keys: ['Enter'], action: 'Confirmar a resposta', phase: 2 },
  { keys: ['Espaço'], action: 'Virar o flashcard nos Ensaios', phase: 2 },
];

const ShortcutsContext = createContext<() => void>(() => {});

/** Opens the shortcuts dialog (for buttons such as the keyboard icon in the header). */
export function useOpenShortcuts(): () => void {
  return useContext(ShortcutsContext);
}

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

export function ShortcutsProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== '?' || event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      event.preventDefault();
      setOpen(true);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <ShortcutsContext.Provider value={() => setOpen(true)}>
      {children}
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Atalhos do teclado"
        description="Tudo no Larnape funciona só com o teclado."
      >
        <dl className="divide-y divide-line">
          {SHORTCUTS.map((shortcut) => (
            <div key={shortcut.action} className="flex items-start justify-between gap-4 py-3">
              <dt className="flex flex-wrap gap-1.5">
                {shortcut.keys.map((key) => (
                  <kbd
                    key={key}
                    className="rounded-sm border border-line-strong bg-sunken px-2 py-0.5 font-mono text-sm text-text"
                  >
                    {key}
                  </kbd>
                ))}
              </dt>
              <dd className="text-right text-sm text-muted">
                {shortcut.action}
                {shortcut.phase && (
                  <Badge className="ml-2" tone="neutral">
                    chega na Fase {shortcut.phase}
                  </Badge>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </Dialog>
    </ShortcutsContext.Provider>
  );
}
