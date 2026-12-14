/**
 * The side menu. The creative name always comes with the common term
 * (briefing §5.1: the metaphor never costs clarity).
 */
import type { IconName } from '../components/ui/Icon.tsx';

export interface NavItem {
  to: string;
  label: string;
  /** Common term, shown under the creative name. */
  plain: string;
  icon: IconName;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: 'Início', plain: 'catálogo', icon: 'home' },
  { to: '/roteiro', label: 'Seu roteiro', plain: 'plano até dez/2027', icon: 'calendar' },
  { to: '/trilha', label: 'Trilha', plain: 'caminho da temporada', icon: 'path' },
  { to: '/ensaios', label: 'Ensaios', plain: 'revisão espaçada', icon: 'cards' },
  { to: '/sala-de-edicao', label: 'Sala de edição', plain: 'revisão de erros', icon: 'scissors' },
  { to: '/laboratorio', label: 'Laboratório', plain: 'SQL, Python e terminal', icon: 'flask' },
  { to: '/carreira', label: 'Carreira', plain: 'Reel e portfólio', icon: 'briefcase' },
  { to: '/pilotos', label: 'Pilotos', plain: 'test-drive de trilhas', icon: 'compass' },
  { to: '/bastidores', label: 'Bastidores', plain: 'painel', icon: 'chart' },
  { to: '/configuracoes', label: 'Configurações', plain: 'perfil, ritmo e backup', icon: 'gear' },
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
    title: 'Trilha',
    plain: 'caminho da temporada',
    phase: 3,
    serves: 'R1 · fundamentos',
    description:
      'A temporada desenhada como um caminho de episódios, especiais e season finale, com os estados bloqueado, disponível, concluído e dominado.',
    items: [
      'Alternância entre Catálogo e Trilha',
      'Capas geradas por código, com a cor e o padrão de cada série',
      'Season finale com entrega real ao fim de cada temporada',
    ],
  },
  '/ensaios': {
    title: 'Ensaios',
    plain: 'revisão espaçada',
    phase: 2,
    serves: 'R1 · fundamentos',
    description:
      'Flashcards revisados no momento certo pelo algoritmo FSRS, com baralhos por fundamento e de inglês técnico.',
    items: [
      'Comandos de Bash, PowerShell e Git, SQL, HTTP, redes e vocabulário técnico',
      'Seus erros viram cards automaticamente',
      'Importação e exportação em CSV compatível com o Anki',
    ],
  },
  '/sala-de-edicao': {
    title: 'Sala de edição',
    plain: 'revisão de erros',
    phase: 2,
    serves: 'R1 · fundamentos',
    description:
      'Onde você refaz as "tomadas" que saíram erradas. Errar faz parte do aprendizado: aqui não há vidas nem punição.',
    items: [
      'Cada erro com a explicação da resposta certa',
      'Feedback específico para a alternativa que você escolheu',
      'Refazer até dominar, intercalando assuntos',
    ],
  },
  '/laboratorio': {
    title: 'Laboratório',
    plain: 'SQL, Python e terminal',
    phase: 4,
    serves: 'R1 · fundamentos',
    description:
      'Sandboxes que rodam no navegador e offline. O terminal é simulado: o app nunca executa comandos reais na sua máquina.',
    items: [
      'SQL com bancos de exemplo e validação pelo resultado',
      'Python com testes automáticos',
      'Terminal simulado de Bash, Git e PowerShell, com ipconfig e ping para o suporte',
      'Jogo Detetive SQL',
    ],
  },
  '/carreira': {
    title: 'Carreira',
    plain: 'Reel, portfólio e credenciais',
    phase: 5,
    serves: 'R2 · evidência e R3 · efetivação',
    description:
      'O que mais pesa na efetivação: o Reel (brag document) semanal, os roteiros de conversa com o gestor, o portfólio e as credenciais.',
    items: [
      'Reel com exportação em Markdown para o relatório semestral e o LinkedIn',
      'Roteiros de 1:1, atualização de status, pedido de feedback e efetivação',
      'Checklist de README para 2 ou 3 projetos',
      'Radar de vagas que você registra à mão, sem scraping',
    ],
  },
  '/pilotos': {
    title: 'Pilotos',
    plain: 'test-drive de trilhas',
    phase: 5,
    serves: 'R3 · efetivação (decisão de trilha até meados de 2027)',
    description:
      'Um trailer por trilha e um piloto de 2 a 4 semanas por camada do projeto. No fim, você renova ou cancela a série.',
    items: [
      'Trailers de Cloud/DevOps, Segurança, Dados, IA aplicada, Back-end, Infra/redes, QA e ERP/SAP',
      'Matriz de decisão com os 5 critérios do relatório, na ordem dada',
      'Ressalvas do relatório visíveis em cada dado de mercado',
    ],
  },
  '/bastidores': {
    title: 'Bastidores',
    plain: 'painel',
    phase: 4,
    serves: 'R1 · fundamentos',
    description:
      'Seus números de estudo, comparados só com você mesmo. Sem ranking com outras pessoas.',
    items: [
      'Mapa de calor dos dias estudados e horas por fundamento',
      'Evolução nas sessões desplugadas (sem IA)',
      'Termômetro de calibração: a confiança que você declarou contra o acerto real',
    ],
  },
};
