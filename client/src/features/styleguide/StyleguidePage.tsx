/**
 * Internal design-system page: tokens with contrast measured live in the
 * current theme, typography, components, mascot and sounds.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Clapper, Wordmark } from '../../components/brand/Brand.tsx';
import { Button, IconButton } from '../../components/ui/Button.tsx';
import { Badge, Callout, Card, ProgressBar } from '../../components/ui/Card.tsx';
import { CheckboxGroup, ChoiceCards, Scale } from '../../components/ui/Choices.tsx';
import { Dialog, Switch } from '../../components/ui/Dialog.tsx';
import { SelectField, TextAreaField, TextField } from '../../components/ui/Field.tsx';
import { Icon, type IconName } from '../../components/ui/Icon.tsx';
import { useActivePerson } from '../../lib/api.ts';
import { playCue, type Cue } from '../../lib/audio.ts';
import { cn } from '../../lib/cn.ts';
import { SERIES_TEXT_CLASS } from '../../lib/labels.ts';
import { usePageTitle } from '../../lib/usePageTitle.ts';
import { SERIES, SERIES_LABELS } from '../../../../shared/domain/catalog.ts';
import {
  MIN_TEXT_CONTRAST,
  MIN_UI_CONTRAST,
  contrastRatio,
} from '../../../../shared/domain/contrast.ts';

const BACKGROUNDS = ['bg', 'surface', 'raised', 'sunken'] as const;

const TOKEN_ROWS: ReadonlyArray<{ token: string; use: string; min: number }> = [
  { token: 'text', use: 'Texto principal', min: MIN_TEXT_CONTRAST },
  { token: 'text-muted', use: 'Texto secundário', min: MIN_TEXT_CONTRAST },
  { token: 'text-subtle', use: 'Legendas', min: MIN_TEXT_CONTRAST },
  { token: 'accent-text', use: 'Links e destaques', min: MIN_TEXT_CONTRAST },
  { token: 'success', use: 'Acerto', min: MIN_TEXT_CONTRAST },
  { token: 'danger', use: 'Erro (coral suave)', min: MIN_TEXT_CONTRAST },
  { token: 'info', use: 'Dicas', min: MIN_TEXT_CONTRAST },
  ...SERIES.map((series) => ({
    token: `series-${series}`,
    use: `Série ${SERIES_LABELS[series]}`,
    min: MIN_TEXT_CONTRAST,
  })),
  { token: 'focus', use: 'Anel de foco', min: MIN_UI_CONTRAST },
  { token: 'border-strong', use: 'Bordas de controles', min: MIN_UI_CONTRAST },
];

const CUES: ReadonlyArray<{ cue: Cue; label: string }> = [
  { cue: 'correct', label: 'Acerto' },
  { cue: 'wrong', label: 'Erro' },
  { cue: 'sceneEnd', label: 'Fim de cena' },
  { cue: 'streak', label: 'Ofensiva mantida' },
  { cue: 'finale', label: 'Season finale' },
];

const TYPE_SCALE = [
  ['text-4xl', '49 px'],
  ['text-3xl', '39 px'],
  ['text-2xl', '31 px'],
  ['text-xl', '25 px'],
  ['text-lg', '20 px'],
  ['text-base', '16 px'],
  ['text-sm', '14 px'],
  ['text-xs', '12 px'],
] as const;

const ICONS: IconName[] = [
  'home',
  'calendar',
  'path',
  'cards',
  'scissors',
  'flask',
  'briefcase',
  'compass',
  'chart',
  'gear',
  'sun',
  'moon',
  'volume',
  'mute',
  'keyboard',
  'check',
  'info',
  'alert',
  'edit',
  'download',
  'upload',
  'arrowRight',
  'arrowLeft',
  'close',
  'refresh',
  'play',
  'sparkle',
  'menu',
  'plus',
  'trash',
  'flag',
  'palette',
  'clock',
];

/** Reads the token values the browser is using right now. */
function useLiveTokens(theme: string | undefined) {
  const [tokens, setTokens] = useState<Record<string, string>>({});
  useEffect(() => {
    // Waits one frame so <html data-theme> already has the new theme.
    const frame = requestAnimationFrame(() => {
      const style = getComputedStyle(document.documentElement);
      const names = [...BACKGROUNDS, ...TOKEN_ROWS.map((r) => r.token), 'accent', 'on-accent'];
      setTokens(
        Object.fromEntries(names.map((name) => [name, style.getPropertyValue(`--${name}`).trim()])),
      );
    });
    return () => cancelAnimationFrame(frame);
  }, [theme]);
  return tokens;
}

function ContrastTable({ tokens }: { tokens: Record<string, string> }) {
  const ready = BACKGROUNDS.every((bg) => tokens[bg]);
  if (!ready) return null;
  const ratio = (fg: string, bg: string) => {
    try {
      return contrastRatio(tokens[fg] ?? '', tokens[bg] ?? '');
    } catch {
      return Number.NaN;
    }
  };

  return (
    // "relative" keeps the screen-reader-only texts (absolutely positioned) inside the
    // scrolling box, so they do not widen the whole page on a phone.
    <div className="relative overflow-x-auto">
      <table className="w-full min-w-[40rem] border-collapse text-sm">
        <caption className="mb-2 text-left text-muted">
          Razão de contraste WCAG 2.2 de cada cor sobre cada fundo do tema atual. Mínimo: 4,5 para
          texto e 3 para foco e bordas.
        </caption>
        <thead>
          <tr className="border-b border-line text-left">
            <th scope="col" className="py-2 pr-3">
              Token
            </th>
            <th scope="col" className="py-2 pr-3">
              Uso
            </th>
            {BACKGROUNDS.map((bg) => (
              <th key={bg} scope="col" className="py-2 pr-3 font-mono">
                {bg}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {TOKEN_ROWS.map((row) => (
            <tr key={row.token} className="border-b border-line">
              <th scope="row" className="py-2 pr-3 text-left">
                <span className="inline-flex items-center gap-2 font-mono font-normal">
                  <span
                    aria-hidden
                    className="h-4 w-4 rounded-sm border border-line"
                    style={{ background: tokens[row.token] }}
                  />
                  {row.token}
                </span>
              </th>
              <td className="py-2 pr-3 text-muted">{row.use}</td>
              {BACKGROUNDS.map((bg) => {
                const value = ratio(row.token, bg);
                const ok = value >= row.min;
                return (
                  <td key={bg} className="py-2 pr-3 font-mono">
                    <span className={ok ? 'text-text' : 'font-bold text-danger'}>
                      {Number.isNaN(value) ? '—' : value.toFixed(2).replace('.', ',')}
                    </span>
                    <span className="sr-only">{ok ? ' (passa)' : ' (não passa)'}</span>
                    {!ok && <Icon name="alert" size={14} className="ml-1 inline text-danger" />}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  const id = `sg-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <section aria-labelledby={id} className="space-y-4">
      <h2 id={id} className="border-b border-line pb-2 text-xl font-bold">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function StyleguidePage() {
  usePageTitle('Styleguide');
  const person = useActivePerson();
  const theme = person?.settings.theme;
  const sound = person?.settings.sound ?? true;
  const tokens = useLiveTokens(theme);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [choice, setChoice] = useState<'a' | 'b'>('a');
  const [checks, setChecks] = useState<number[]>([1, 3]);
  const [scale, setScale] = useState(3);
  const [toggle, setToggle] = useState(true);
  const [mood, setMood] = useState<'idle' | 'cheer'>('idle');

  return (
    <div className="space-y-12">
      <header className="space-y-2">
        <p className="font-mono text-sm text-accent-text">INT. STYLEGUIDE — USO INTERNO</p>
        <h1 className="text-3xl font-bold">Design system do Larnape</h1>
        <p className="text-muted">
          “O roteiro encontra o código”. Troque o tema no topo da página: a tabela de contraste é
          recalculada com as cores em uso.
        </p>
      </header>

      <Block title="Contraste (calculado ao vivo)">
        <ContrastTable tokens={tokens} />
        {tokens.accent && tokens['on-accent'] && (
          <p className="text-sm text-muted">
            Texto do botão principal sobre o âmbar:{' '}
            <strong className="font-mono text-text">
              {contrastRatio(tokens['on-accent'], tokens.accent).toFixed(2).replace('.', ',')}
            </strong>
          </p>
        )}
      </Block>

      <Block title="Cores das séries">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {SERIES.map((series) => (
            <li key={series} className="rounded-md border border-line bg-surface p-4">
              <span className={cn('font-mono font-bold', SERIES_TEXT_CLASS[series])}>
                {SERIES_LABELS[series]}
              </span>
              <span className="block font-mono text-xs text-subtle">--series-{series}</span>
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted">
          A cor nunca é o único sinal: cada série também tem ícone e rótulo.
        </p>
      </Block>

      <Block title="Tipografia">
        <p className="text-sm text-muted">
          Títulos, código e números em JetBrains Mono. Corpo em Atkinson Hyperlegible Next. Escala
          de 1,25 com base de 16 px. As duas fontes têm licença OFL e vêm empacotadas.
        </p>
        <div className="space-y-2">
          {TYPE_SCALE.map(([size, px]) => (
            <p key={size} className={cn(size, size.match(/xl/) ? 'font-mono font-bold' : '')}>
              <span className="mr-3 font-mono text-xs text-subtle">{px}</span>
              EP. 03 · SQL — Terça, noite
            </p>
          ))}
        </div>
      </Block>

      <Block title="Botões e ícones">
        <div className="flex flex-wrap gap-3">
          <Button variant="primary" icon="play">
            Ação!
          </Button>
          <Button>Secundário</Button>
          <Button variant="ghost">Discreto</Button>
          <Button variant="danger" icon="trash">
            Remover
          </Button>
          <Button disabled>Desabilitado</Button>
          <Button size="sm">Pequeno</Button>
          <Button size="lg" variant="primary">
            Grande
          </Button>
        </div>
        <ul className="flex flex-wrap gap-2" aria-label="Ícones">
          {ICONS.map((name) => (
            <li
              key={name}
              className="flex w-24 flex-col items-center gap-1 rounded-md border border-line p-2 text-xs text-muted"
            >
              <Icon name={name} />
              <span className="font-mono">{name}</span>
            </li>
          ))}
        </ul>
      </Block>

      <Block title="Selos, avisos e progresso">
        <div className="flex flex-wrap gap-2">
          <Badge>neutro</Badge>
          <Badge tone="accent" icon="clock">
            em 12 dias
          </Badge>
          <Badge tone="success" icon="check">
            Verificado pelo relatório
          </Badge>
          <Badge tone="info">estimativa</Badge>
          <Badge tone="danger">erro</Badge>
          <Badge tone="neutral">link não verificado</Badge>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <Callout tone="info" title="Informação">
            Dicas e contexto.
          </Callout>
          <Callout tone="accent" title="Destaque">
            Algo que merece atenção.
          </Callout>
          <Callout tone="success" title="Deu certo">
            Ação concluída.
          </Callout>
          <Callout tone="danger" title="Erro">
            Errar faz parte: o erro vai para a Sala de edição.
          </Callout>
        </div>
        <ProgressBar value={7} max={12} label="Exemplo de progresso: arco 7 de 12" />
        <Card>Um card simples sobre a superfície.</Card>
      </Block>

      <Block title="Formulários">
        <div className="grid gap-5 md:grid-cols-2">
          <TextField label="Campo de texto" placeholder="Digite algo" />
          <TextField label="Com erro" defaultValue="abc" error="Mensagem de erro específica." />
          <SelectField
            label="Seleção"
            options={[
              { value: 'a', label: 'Opção A' },
              { value: 'b', label: 'Opção B' },
            ]}
          />
          <TextAreaField label="Texto longo" optional hint="Uma dica de preenchimento." />
          <ChoiceCards
            legend="Escolha única (setas trocam a opção)"
            value={choice}
            onChange={setChoice}
            options={[
              { value: 'a', label: 'Primeira', description: 'Com descrição' },
              { value: 'b', label: 'Segunda' },
            ]}
          />
          <CheckboxGroup
            legend="Várias escolhas"
            compact
            values={checks}
            onChange={setChecks}
            options={[1, 2, 3, 4, 5, 6, 7].map((n) => ({ value: n, label: String(n) }))}
          />
          <Scale
            legend="Escala de 1 a 5"
            value={scale}
            onChange={setScale}
            minLabel="pouco"
            maxLabel="muito"
          />
          <Switch
            label="Interruptor"
            description="Liga e desliga."
            checked={toggle}
            onCheckedChange={setToggle}
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => setDialogOpen(true)}>Abrir diálogo</Button>
          <IconButton icon="info" label="Botão só com ícone" />
        </div>
        <Dialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          title="Diálogo"
          description="Prende o foco, fecha com Esc e devolve o foco ao botão que o abriu."
        >
          <Button variant="primary" onClick={() => setDialogOpen(false)}>
            Entendi
          </Button>
        </Dialog>
      </Block>

      <Block title="Marca e mascote">
        <div className="flex flex-wrap items-center gap-8">
          <Wordmark className="text-3xl" />
          <button
            type="button"
            className="rounded-md p-2"
            aria-label={mood === 'idle' ? 'Animar a claquete' : 'Fechar a claquete'}
            onClick={() => setMood((m) => (m === 'idle' ? 'cheer' : 'idle'))}
          >
            <Clapper size={120} mood={mood} />
          </button>
        </div>
        <p className="text-sm text-muted">
          A claquete é original, feita com formas simples em SVG e com as cores do tema.
        </p>
      </Block>

      <Block title="Sons">
        <p className="text-sm text-muted">
          Tons sintetizados no navegador (Web Audio), sem nenhum arquivo de áudio de terceiros.
          {!sound && ' Os sons estão desligados: ligue no botão de volume do topo para ouvir.'}
        </p>
        <div className="flex flex-wrap gap-2">
          {CUES.map(({ cue, label }) => (
            <Button key={cue} size="sm" icon="volume" onClick={() => playCue(cue, sound)}>
              {label}
            </Button>
          ))}
        </div>
      </Block>

      <Block title="Movimento">
        <p className="text-sm text-muted">
          Durações de 120, 200, 320 e 560 ms. Com “reduzir animações” (no Windows ou em
          Configurações), ficam só transições muito curtas, sem deslocamento.
        </p>
        <div className="animate-rise rounded-md border border-line bg-surface p-4">
          Este bloco entra com a animação padrão de entrada.
        </div>
      </Block>
    </div>
  );
}
