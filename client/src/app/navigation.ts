/**
 * The menu. The creative name always comes with the common term (briefing §5.1:
 * the metaphor never costs clarity). Texts are Portuguese keys, shown with t().
 */
import type { IconName } from '../components/ui/Icon.tsx';
import { msg } from '../i18n/index.tsx';

export interface NavItem {
  to: string;
  label: string;
  /** Common term, shown under the creative name. */
  plain: string;
  icon: IconName;
}

/** The first four, plus a "Mais" button, form the tab bar at the bottom of a phone. */
export const PHONE_TABS = ['/', '/roteiro', '/trilha', '/ensaios'] as const;

export const NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: msg('Início'), plain: msg('catálogo'), icon: 'home' },
  {
    to: '/roteiro',
    label: msg('Seu roteiro'),
    plain: msg('seu plano com datas'),
    icon: 'calendar',
  },
  { to: '/trilha', label: msg('Trilha'), plain: msg('caminho da temporada'), icon: 'path' },
  { to: '/ensaios', label: msg('Ensaios'), plain: msg('revisão espaçada'), icon: 'cards' },
  {
    to: '/sala-de-edicao',
    label: msg('Sala de edição'),
    plain: msg('revisão de erros'),
    icon: 'scissors',
  },
  {
    to: '/laboratorio',
    label: msg('Laboratório'),
    plain: msg('SQL, Python e terminal'),
    icon: 'flask',
  },
  { to: '/carreira', label: msg('Carreira'), plain: msg('Reel e portfólio'), icon: 'briefcase' },
  { to: '/pilotos', label: msg('Pilotos'), plain: msg('test-drive de trilhas'), icon: 'compass' },
  { to: '/bastidores', label: msg('Bastidores'), plain: msg('painel'), icon: 'chart' },
  {
    to: '/configuracoes',
    label: msg('Configurações'),
    plain: msg('perfil, ritmo e backup'),
    icon: 'gear',
  },
];

/** Screens that exist in the menu but arrive in a later phase (docs/plano-fase-0.md §8). */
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
  '/trilha': {
    title: msg('Trilha'),
    plain: msg('caminho da temporada'),
    phase: 3,
    serves: msg('R1 · fundamentos'),
    description: msg(
      'A temporada desenhada como um caminho de episódios, especiais e season finale. Cada episódio abre quando você conclui os que vêm antes dele, não por data.',
    ),
    items: [
      msg('Estados bloqueado, disponível, concluído e dominado'),
      msg('O nivelamento libera o que você já sabe'),
      msg('Alternância entre Catálogo e Trilha'),
      msg('Capas geradas por código, com a cor e o padrão de cada série'),
      msg('Season finale com entrega real ao fim de cada temporada'),
    ],
  },
  '/ensaios': {
    title: msg('Ensaios'),
    plain: msg('revisão espaçada'),
    phase: 2,
    serves: msg('R1 · fundamentos'),
    description: msg(
      'Flashcards revisados no momento certo pelo algoritmo FSRS, com baralhos por fundamento e de inglês técnico.',
    ),
    items: [
      msg('Comandos de Bash, PowerShell e Git, SQL, HTTP, redes e vocabulário técnico'),
      msg('Seus erros viram cards automaticamente'),
      msg('Importação e exportação em CSV compatível com o Anki'),
    ],
  },
  '/sala-de-edicao': {
    title: msg('Sala de edição'),
    plain: msg('revisão de erros'),
    phase: 2,
    serves: msg('R1 · fundamentos'),
    description: msg(
      'Onde você refaz as "tomadas" que saíram erradas. Errar faz parte do aprendizado: aqui não há vidas nem punição.',
    ),
    items: [
      msg('Cada erro com a explicação da resposta certa'),
      msg('Feedback específico para a alternativa que você escolheu'),
      msg('Refazer até dominar, intercalando assuntos'),
    ],
  },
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
