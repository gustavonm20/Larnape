/**
 * Internal design-system page (docs/adr/0017): the screen, the color bars,
 * the rows, tokens with contrast measured live in the current theme,
 * typography, components, mascot and sounds.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Clapper, Wordmark } from '../../components/brand/Brand.tsx';
import { Button, IconButton } from '../../components/ui/Button.tsx';
import { Badge, Callout, Card, ProgressBar } from '../../components/ui/Card.tsx';
import { CheckboxGroup, ChoiceCards, Scale } from '../../components/ui/Choices.tsx';
import { Dialog, Switch } from '../../components/ui/Dialog.tsx';
import { SelectField, TextAreaField, TextField } from '../../components/ui/Field.tsx';
import { Icon, type IconName } from '../../components/ui/Icon.tsx';
import { BAR_FILL, DayBreak, PageHeader, Strip } from '../../components/ui/Strip.tsx';
import { msg, useI18n } from '../../i18n/index.tsx';
import { useActivePerson } from '../../lib/api.ts';
import { playCue, type Cue } from '../../lib/audio.ts';
import { cn } from '../../lib/cn.ts';
import { SERIES_TEXT_CLASS } from '../../lib/labels.ts';
import { usePageTitle } from '../../lib/usePageTitle.ts';
import { SERIES, SERIES_LABELS, WEEKDAY_LABELS } from '../../../../shared/domain/catalog.ts';
import {
  MIN_TEXT_CONTRAST,
  MIN_UI_CONTRAST,
  contrastRatio,
} from '../../../../shared/domain/contrast.ts';

const BACKGROUNDS = ['bg', 'surface', 'raised', 'sunken'] as const;

const TOKEN_ROWS: ReadonlyArray<{ token: string; use: string; min: number }> = [
  { token: 'text', use: msg('Texto principal'), min: MIN_TEXT_CONTRAST },
  { token: 'text-muted', use: msg('Texto secundário'), min: MIN_TEXT_CONTRAST },
  { token: 'text-subtle', use: msg('Legendas'), min: MIN_TEXT_CONTRAST },
  { token: 'accent-text', use: msg('Links e destaques'), min: MIN_TEXT_CONTRAST },
  { token: 'success', use: msg('Acerto'), min: MIN_TEXT_CONTRAST },
  { token: 'danger', use: msg('Erro (coral suave)'), min: MIN_TEXT_CONTRAST },
  { token: 'info', use: msg('Dicas'), min: MIN_TEXT_CONTRAST },
  ...SERIES.map((series) => ({
    token: `series-${series}`,
    use: SERIES_LABELS[series],
    min: MIN_TEXT_CONTRAST,
  })),
  { token: 'focus', use: msg('Anel de foco'), min: MIN_UI_CONTRAST },
  { token: 'border-strong', use: msg('Bordas de controles'), min: MIN_UI_CONTRAST },
];

const CUES: ReadonlyArray<{ cue: Cue; label: string }> = [
  { cue: 'correct', label: msg('Acerto') },
  { cue: 'wrong', label: msg('Erro') },
  { cue: 'sceneEnd', label: msg('Fim de etapa') },
  { cue: 'streak', label: msg('Ofensiva mantida') },
  { cue: 'finale', label: msg('Season finale') },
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
  'users',
  'target',
];

/** Reads the token values the browser is using right now. */
function useLiveTokens(theme: string | undefined) {
  const [tokens, setTokens] = useState<Record<string, string>>({});
  useEffect(() => {
    // Waits one frame so <html data-theme> already has the new theme.
    const frame = requestAnimationFrame(() => {
      const style = getComputedStyle(document.documentElement);
      const names = [
        ...BACKGROUNDS,
        ...TOKEN_ROWS.map((r) => r.token),
        'accent',
        'on-accent',
        'ink',
        ...SERIES.map((s) => `bar-${s}`),
      ];
      setTokens(
        Object.fromEntries(names.map((name) => [name, style.getPropertyValue(`--${name}`).trim()])),
      );
    });
    return () => cancelAnimationFrame(frame);
  }, [theme]);
  return tokens;
}

const formatRatio = (value: number) =>
  Number.isNaN(value) ? '—' : value.toFixed(2).replace('.', ',');

function ContrastTable({ tokens }: { tokens: Record<string, string> }) {
  const { t } = useI18n();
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
          {t(
            'Razão de contraste WCAG 2.2 de cada cor sobre cada fundo do tema atual. Mínimo: 4,5 para texto e 3 para foco e bordas.',
          )}
        </caption>
        <thead>
          <tr className="border-b border-line text-left">
            <th scope="col" className="py-2 pr-3">
              {t('Token')}
            </th>
            <th scope="col" className="py-2 pr-3">
              {t('Uso')}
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
                    className="h-4 w-4 rounded-[2px] border border-line"
                    style={{ background: tokens[row.token] }}
                  />
                  {row.token}
                </span>
              </th>
              <td className="py-2 pr-3 text-muted">{t(row.use)}</td>
              {BACKGROUNDS.map((bg) => {
                const value = ratio(row.token, bg);
                const ok = value >= row.min;
                return (
                  <td key={bg} className="figures py-2 pr-3">
                    <span className={ok ? 'text-text' : 'font-bold text-danger'}>
                      {formatRatio(value)}
                    </span>
                    <span className="sr-only">{ok ? t(' (passa)') : t(' (não passa)')}</span>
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
    <section aria-labelledby={id} className="space-y-4 border-t border-line pt-8">
      <h2 id={id} className="text-2xl">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function StyleguidePage() {
  usePageTitle('Styleguide');
  const { t } = useI18n();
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
      <PageHeader
        title={t('Design system do Larnape')}
        lead={t(
          'Horário nobre nas cores do logo: o Larnape é o seu canal e a semana é a sua programação. A moldura é a tinta e o papel do logo, a ação principal leva o azul dele e o conteúdo, as cores das séries nas barras de um sinal de teste. Troque o tema no topo da página: a tabela de contraste é recalculada com as cores em uso.',
        )}
      />

      <Block title={t('A tela grande')}>
        <p className="max-w-[65ch] text-sm text-muted">
          {t(
            'O elemento ousado de cada página: uma tela grande, na cor da série, com as linhas finas de uma TV de tubo. Aparece em Estudar (a sugestão de hoje), no resumo das lições e no card da Revisão. Uma por página.',
          )}
        </p>
        <div
          className={cn(
            'scanlines rounded-[var(--radius-screen)] px-6 py-8 text-ink sm:px-10',
            BAR_FILL.data,
          )}
        >
          <p className="text-sm font-bold">{t(WEEKDAY_LABELS[2].long)}</p>
          <p className="mt-2 font-display text-3xl font-bold tracking-[-0.03em]">
            {t('SQL e modelagem de dados')}
          </p>
          <p className="mt-2 text-ink-muted">
            {t('Uma lição de {n} min no seu ritmo.', { n: 40 })}
          </p>
        </div>
      </Block>

      <Block title={t('As barras de cor')}>
        <p className="max-w-[65ch] text-sm text-muted">
          {t(
            'Oito cores de série, iguais nos dois temas, sempre com tinta escura por cima. Aparecem nas fichas das linhas, nas barras da semana e na linha do tempo das temporadas. A cor nunca é o único sinal: o texto sempre diz a série.',
          )}
        </p>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {SERIES.map((series) => (
            <li
              key={series}
              className={cn(
                'flex min-h-24 flex-col justify-between rounded-[14px] p-3 text-ink',
                BAR_FILL[series],
              )}
            >
              <span className="font-bold">{t(SERIES_LABELS[series])}</span>
              <span className="figures text-xs">
                {tokens.ink && tokens[`bar-${series}`]
                  ? t('tinta: {ratio}', {
                      ratio: formatRatio(contrastRatio(tokens.ink, tokens[`bar-${series}`]!)),
                    })
                  : ''}
              </span>
            </li>
          ))}
        </ul>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {SERIES.map((series) => (
            <li key={series} className="rounded-[14px] border border-line bg-surface p-4">
              <span className={cn('font-bold', SERIES_TEXT_CLASS[series])}>
                {t(SERIES_LABELS[series])}
              </span>
              <span className="block font-mono text-xs text-subtle">--series-{series}</span>
            </li>
          ))}
        </ul>
      </Block>

      <Block title={t('Linhas')}>
        <p className="max-w-[65ch] text-sm text-muted">
          {t(
            'Tudo o que tem data ou ordem é uma linha neutra com uma ficha na cor da série, como o número do canal. A ficha contornada guarda a cor cheia para o que importa mais.',
          )}
        </p>
        <div className="grid gap-2">
          <Strip
            size="lg"
            drawTab
            tone="data"
            lead={t(WEEKDAY_LABELS[2].short)}
            title={t('SQL e modelagem de dados')}
            detail={t('Uma lição de {n} min no seu ritmo.', { n: 40 })}
          />
          <Strip tone="code" lead={1} title={t(SERIES_LABELS.code)} detail={t('ficha cheia')} />
          <Strip
            quiet
            tone="tools"
            lead={2}
            title={t(SERIES_LABELS.tools)}
            detail={t('ficha contornada')}
          />
          <Strip
            tone="plain"
            size="sm"
            lead={t(WEEKDAY_LABELS[7].short)}
            title={t('Folga planejada')}
          />
          <Strip pending title={t('Uma linha que ainda não abriu (borda tracejada)')} />
        </div>
        <DayBreak>{t('Nome de um grupo de linhas')}</DayBreak>
      </Block>

      <Block title={t('Contraste (calculado ao vivo)')}>
        <ContrastTable tokens={tokens} />
        {tokens.accent && tokens['on-accent'] && (
          <p className="text-sm text-muted">
            {t('Texto do botão principal:')}{' '}
            <strong className="figures text-text">
              {formatRatio(contrastRatio(tokens['on-accent'], tokens.accent))}
            </strong>
          </p>
        )}
      </Block>

      <Block title={t('Tipografia')}>
        <p className="max-w-[65ch] text-sm text-muted">
          {t(
            'Títulos e números grandes em Unbounded, larga e arredondada como a vinheta de um canal. O resto em Atkinson Hyperlegible Next, pensada para leitura. JetBrains Mono só em código. Escala de 1,25 com base de 16 px. As três fontes têm licença OFL e vêm empacotadas.',
          )}
        </p>
        <p className="font-display text-4xl font-bold tracking-[-0.03em]">
          {t('Sua carreira é uma série.')}
        </p>
        <div className="space-y-2">
          {TYPE_SCALE.map(([size, px]) => (
            <p key={size} className={size}>
              <span className="figures mr-3 text-xs text-subtle">{px}</span>
              {t('Terça é dia de SQL no seu ritmo')}
            </p>
          ))}
        </div>
        <pre className="overflow-x-auto rounded-[14px] bg-sunken p-4 font-mono text-sm">
          SELECT nome FROM licoes WHERE temporada = 1;
        </pre>
      </Block>

      <Block title={t('Botões e ícones')}>
        <div className="flex flex-wrap gap-3">
          <Button variant="primary" icon="play">
            {t('Ação!')}
          </Button>
          <Button>{t('Secundário')}</Button>
          <Button variant="ghost">{t('Discreto')}</Button>
          <Button variant="danger" icon="trash">
            {t('Remover')}
          </Button>
          <Button disabled>{t('Desabilitado')}</Button>
          <Button size="sm">{t('Pequeno')}</Button>
          <Button size="lg" variant="primary">
            {t('Grande')}
          </Button>
        </div>
        <ul className="flex flex-wrap gap-2" aria-label={t('Ícones')}>
          {ICONS.map((name) => (
            <li
              key={name}
              className="flex w-24 flex-col items-center gap-1 rounded-[12px] border border-line p-2 text-xs text-muted"
            >
              <Icon name={name} />
              <span className="font-mono">{name}</span>
            </li>
          ))}
        </ul>
      </Block>

      <Block title={t('Selos, avisos e progresso')}>
        <div className="flex flex-wrap gap-2">
          <Badge>{t('neutro')}</Badge>
          <Badge tone="accent" icon="clock">
            {t('em {n} dias', { n: 12 })}
          </Badge>
          <Badge tone="success" icon="check">
            {t('Verificado pelo relatório')}
          </Badge>
          <Badge tone="info">{t('estimativa')}</Badge>
          <Badge tone="danger">{t('erro')}</Badge>
          <Badge tone="neutral">{t('link não verificado')}</Badge>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <Callout tone="info" title={t('Informação')}>
            {t('Dicas e contexto.')}
          </Callout>
          <Callout tone="accent" title={t('Destaque')}>
            {t('Algo que merece atenção.')}
          </Callout>
          <Callout tone="success" title={t('Deu certo')}>
            {t('Ação concluída.')}
          </Callout>
          <Callout tone="danger" title={t('Erro')}>
            {t('Errar faz parte: o exercício volta em Refazer erros.')}
          </Callout>
        </div>
        <ProgressBar value={7} max={12} label={t('Exemplo de progresso: arco 7 de 12')} />
        <Card>{t('Um painel simples sobre o quadro.')}</Card>
      </Block>

      <Block title={t('Formulários')}>
        <div className="grid gap-5 md:grid-cols-2">
          <TextField label={t('Campo de texto')} placeholder={t('Digite algo')} />
          <TextField
            label={t('Com erro')}
            defaultValue="abc"
            error={msg('Mensagem de erro específica.')}
          />
          <SelectField
            label={t('Seleção')}
            options={[
              { value: 'a', label: t('Opção A') },
              { value: 'b', label: t('Opção B') },
            ]}
          />
          <TextAreaField label={t('Texto longo')} optional hint={t('Uma dica de preenchimento.')} />
          <ChoiceCards
            legend={t('Escolha única (setas trocam a opção)')}
            value={choice}
            onChange={setChoice}
            options={[
              { value: 'a', label: t('Primeira'), description: t('Com descrição') },
              { value: 'b', label: t('Segunda') },
            ]}
          />
          <CheckboxGroup
            legend={t('Várias escolhas')}
            compact
            values={checks}
            onChange={setChecks}
            options={[1, 2, 3, 4, 5, 6, 7].map((n) => ({ value: n, label: String(n) }))}
          />
          <Scale
            legend={t('Escala de 1 a 5')}
            value={scale}
            onChange={setScale}
            minLabel={t('pouco')}
            maxLabel={t('muito')}
          />
          <Switch
            label={t('Interruptor')}
            description={t('Liga e desliga.')}
            checked={toggle}
            onCheckedChange={setToggle}
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => setDialogOpen(true)}>{t('Abrir diálogo')}</Button>
          <IconButton icon="info" label={t('Botão só com ícone')} />
        </div>
        <Dialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          title={t('Diálogo')}
          description={t('Prende o foco, fecha com Esc e devolve o foco ao botão que o abriu.')}
        >
          <Button variant="primary" onClick={() => setDialogOpen(false)}>
            {t('Entendi')}
          </Button>
        </Dialog>
      </Block>

      <Block title={t('Marca e mascote')}>
        <div className="flex flex-wrap items-center gap-8">
          <Wordmark className="text-3xl" />
          <button
            type="button"
            className="rounded-[12px] p-2"
            aria-label={mood === 'idle' ? t('Animar a claquete') : t('Fechar a claquete')}
            onClick={() => setMood((m) => (m === 'idle' ? 'cheer' : 'idle'))}
          >
            <Clapper size={120} mood={mood} />
          </button>
        </div>
        <p className="text-sm text-muted">
          {t(
            'O logo Page-Step vem do mesmo desenho dos arquivos de docs/marca: no tema escuro, a lombada e o nome passam para o papel. A claquete é original, feita com formas simples em SVG e com as cores do tema.',
          )}
        </p>
      </Block>

      <Block title={t('Sons')}>
        <p className="text-sm text-muted">
          {t(
            'Tons sintetizados no navegador (Web Audio), sem nenhum arquivo de áudio de terceiros.',
          )}
          {!sound &&
            ` ${t('Os sons estão desligados: ligue no botão de volume do topo para ouvir.')}`}
        </p>
        <div className="flex flex-wrap gap-2">
          {CUES.map(({ cue, label }) => (
            <Button key={cue} size="sm" icon="volume" onClick={() => playCue(cue, sound)}>
              {t(label)}
            </Button>
          ))}
        </div>
      </Block>

      <Block title={t('Movimento')}>
        <p className="max-w-[65ch] text-sm text-muted">
          {t(
            'Um único momento na abertura da página: a aba da tira de hoje é desenhada de cima para baixo (só transform, leve no celular). O resto só responde ao que você faz: abrir, marcar, confirmar. Com “reduzir animações” (no sistema ou em Configurações), ficam só transições muito curtas.',
          )}
        </p>
      </Block>
    </div>
  );
}
