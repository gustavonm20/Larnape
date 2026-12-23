/**
 * The menu. The creative name always comes with the common term (briefing §5.1:
 * the metaphor never costs clarity). Texts are Portuguese keys, shown with t().
 */
import type { IconName } from '../components/ui/Icon.tsx';
import { msg } from '../i18n/index.tsx';

export interface NavItem {
  to: string;
  label: string;
  /** A shorter label for the phone's tab bar, when the full one would be cut. */
  short?: string;
  /** Common term, shown under the creative name. */
  plain: string;
  icon: IconName;
}

/** The first four, plus a "Mais" button, form the tab bar at the bottom of a phone. */
export const PHONE_TABS = ['/', '/ingles', '/ensaios', '/roteiro'] as const;

export const NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: msg('Estudar'), plain: msg('escolha o tema de hoje'), icon: 'home' },
  {
    to: '/ingles',
    label: msg('Inglês'),
    plain: msg('aulas com áudio e diálogos'),
    icon: 'headphones',
  },
  { to: '/ensaios', label: msg('Revisão'), plain: msg('cards para não esquecer'), icon: 'cards' },
  {
    to: '/sala-de-edicao',
    label: msg('Refazer erros'),
    plain: msg('o que você errou, de novo'),
    icon: 'scissors',
  },
  {
    to: '/roteiro',
    label: msg('Seu plano'),
    short: msg('Plano'),
    plain: msg('metas e datas sugeridas'),
    icon: 'calendar',
  },
  {
    to: '/configuracoes',
    label: msg('Configurações'),
    plain: msg('perfil, ritmo e backup'),
    icon: 'gear',
  },
];

/**
 * The menu of the Modo Trabalho: two things to do, then the settings. Common names
 * only, no series terms, so a colleague looking at the screen sees a plain notebook.
 */
export const WORK_NAV_ITEMS: readonly NavItem[] = [
  {
    to: '/trabalho',
    label: msg('Criar chamado'),
    short: msg('Chamado'),
    plain: msg('sala e o que aconteceu'),
    icon: 'ticket',
  },
  {
    to: '/trabalho/anotacoes',
    label: msg('Anotações'),
    plain: msg('escreva e guarde'),
    icon: 'note',
  },
  {
    to: '/configuracoes',
    label: msg('Configurações'),
    plain: msg('perfil, aparência e backup'),
    icon: 'gear',
  },
];

/** Screens that arrive in a later phase (docs/plano-fase-0.md §8), listed in /em-breve. */
export interface ComingSoon {
  title: string;
  plain: string;
  phase: number;
  /** Which result of the briefing (R1, R2, R3) the screen serves. */
  serves: string;
  description: string;
  items: string[];
}

export const COMING_SOON: Record<string, ComingSoon> = {
  '/laboratorio': {
    title: msg('Laboratório'),
    plain: msg('SQL, Python e terminal'),
    phase: 4,
    serves: msg('R1 · fundamentos'),
    description: msg(
      'Sandboxes que rodam no navegador e offline. O terminal é simulado: o app nunca executa comandos reais na sua máquina.',
    ),
    items: [
      msg('SQL com bancos de exemplo e validação pelo resultado'),
      msg('Python com testes automáticos'),
      msg('Terminal simulado de Bash, Git e PowerShell, com ipconfig e ping para o suporte'),
      msg('Jogo Detetive SQL'),
    ],
  },
  '/carreira': {
    title: msg('Carreira'),
    plain: msg('Reel, portfólio e credenciais'),
    phase: 5,
    serves: msg('R2 · evidência e R3 · efetivação'),
    description: msg(
      'O que mais pesa na efetivação: o Reel (brag document) semanal, os roteiros de conversa com o gestor, o portfólio e as credenciais.',
    ),
    items: [
      msg('Reel com exportação em Markdown para o relatório semestral e o LinkedIn'),
      msg('Roteiros de 1:1, atualização de status, pedido de feedback e efetivação'),
      msg('Checklist de README para 2 ou 3 projetos'),
      msg('Radar de vagas que você registra à mão, sem scraping'),
    ],
  },
  '/pilotos': {
    title: msg('Pilotos'),
    plain: msg('test-drive de trilhas'),
    phase: 5,
    serves: msg('R3 · efetivação (decisão de trilha até meados de 2027)'),
    description: msg(
      'Um trailer por trilha e um piloto de 2 a 4 semanas por camada do projeto. No fim, você renova ou cancela a série.',
    ),
    items: [
      msg(
        'Trailers de Cloud/DevOps, Segurança, Dados, IA aplicada, Back-end, Infra/redes, QA e ERP/SAP',
      ),
      msg('Matriz de decisão com os 5 critérios do relatório, na ordem dada'),
      msg('Ressalvas do relatório visíveis em cada dado de mercado'),
    ],
  },
  '/bastidores': {
    title: msg('Bastidores'),
    plain: msg('painel'),
    phase: 4,
    serves: msg('R1 · fundamentos'),
    description: msg(
      'Seus números de estudo, comparados só com você mesmo. Sem ranking com outras pessoas.',
    ),
    items: [
      msg('Mapa de calor dos dias estudados e horas por fundamento'),
      msg('Evolução nas sessões desplugadas (sem IA)'),
      msg('Termômetro de calibração: a confiança que você declarou contra o acerto real'),
    ],
  },
};
