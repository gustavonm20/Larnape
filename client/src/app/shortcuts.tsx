/**
 * The "?" shortcut and the dialog that lists every keyboard shortcut.
 * The listener ignores keys typed inside fields, so "?" can still be written.
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Dialog } from '../components/ui/Dialog.tsx';
import { Badge } from '../components/ui/Card.tsx';
import { msg, useI18n } from '../i18n/index.tsx';

interface Shortcut {
  keys: string[];
  action: string;
  /** Phase in which the shortcut starts doing something; undefined = already works. */
  phase?: number;
}

export const SHORTCUTS: readonly Shortcut[] = [
  { keys: ['?'], action: msg('Mostrar esta lista de atalhos') },
  { keys: ['Tab', msg('Shift + Tab')], action: msg('Ir para o próximo controle ou voltar') },
  { keys: [msg('Setas')], action: msg('Trocar a opção marcada num grupo de escolhas') },
  { keys: ['Esc'], action: msg('Fechar um diálogo') },
  { keys: ['1', '2', '3', '4'], action: msg('Escolher uma alternativa num exercício') },
  { keys: ['Enter'], action: msg('Confirmar a resposta ou seguir para o próximo exercício') },
  { keys: [msg('Espaço')], action: msg('Mostrar a resposta do card na Revisão') },
  { keys: ['1', '2', '3', '4'], action: msg('Responder o card: De novo, Difícil, Bom ou Fácil') },
  { keys: ['n'], action: msg('Abrir uma nota rápida (no modo Trabalho)') },
  { keys: ['Ctrl + Enter'], action: msg('Criar o chamado ou guardar a anotação') },
  {
    keys: [msg('Alt + ↑'), msg('Alt + ↓')],
    action: msg('Mudar a ordem de uma anotação na árvore'),
  },
  {
    keys: [msg('Alt + →'), msg('Alt + ←')],
    action: msg('Pôr uma anotação dentro da de cima ou tirá-la um nível'),
  },
];

const ShortcutsContext = createContext<() => void>(() => {});

/** Opens the shortcuts dialog (for buttons such as the keyboard icon in the header). */
export function useOpenShortcuts(): () => void {
  return useContext(ShortcutsContext);
}

/** Inputs that take no typing: a key pressed on them can still be a shortcut. */
const NON_TEXT_INPUTS = new Set(['radio', 'checkbox', 'button', 'submit', 'reset', 'range']);

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    (target instanceof HTMLInputElement && !NON_TEXT_INPUTS.has(target.type)) ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

export function ShortcutsProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { t } = useI18n();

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
        title={t('Atalhos do teclado')}
        description={t('Tudo no Larnape funciona só com o teclado.')}
      >
        <dl className="divide-y divide-line">
          {SHORTCUTS.map((shortcut) => (
            <div key={shortcut.action} className="flex items-start justify-between gap-4 py-3">
              <dt className="flex flex-wrap gap-1.5">
                {shortcut.keys.map((key) => (
                  <kbd
                    key={key}
                    className="rounded-[8px] border border-line-strong bg-sunken px-2 py-0.5 font-mono text-sm text-text"
                  >
                    {t(key)}
                  </kbd>
                ))}
              </dt>
              <dd className="text-right text-sm text-muted">
                {t(shortcut.action)}
                {shortcut.phase && (
                  <Badge className="ml-2" tone="neutral">
                    {t('chega na Fase {phase}', { phase: shortcut.phase })}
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
