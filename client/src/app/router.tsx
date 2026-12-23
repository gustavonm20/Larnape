/** Every screen and its address. Paths in Portuguese, like the interface. */
import type { RouteObject } from 'react-router';
import { AppShell } from './AppShell.tsx';
import { Root } from './Root.tsx';
import { RouteError } from './RouteError.tsx';
import { COMING_SOON } from './navigation.ts';
import { ComingSoonIndexPage, ComingSoonPage } from '../features/coming-soon/ComingSoonPage.tsx';
import { HomePage } from '../features/home/HomePage.tsx';
import { NotFoundPage } from '../features/not-found/NotFoundPage.tsx';
import { OnboardingPage } from '../features/onboarding/OnboardingPage.tsx';
import { PeoplePage } from '../features/people/PeoplePage.tsx';
import { DecksPage } from '../features/review/DecksPage.tsx';
import { EditRoomPage } from '../features/practice/EditRoomPage.tsx';
import { PlacementPage } from '../features/practice/PlacementPage.tsx';
import { UnpluggedPage } from '../features/practice/UnpluggedPage.tsx';
import { ReviewPage } from '../features/review/ReviewPage.tsx';
import { RoteiroPage } from '../features/roteiro/RoteiroPage.tsx';
import { SettingsPage } from '../features/settings/SettingsPage.tsx';
import { EnglishPage } from '../features/study/EnglishPage.tsx';
import { LessonPage } from '../features/study/LessonPage.tsx';
import { PracticeRoundPage } from '../features/study/PracticeRoundPage.tsx';
import { TopicPage } from '../features/study/TopicPage.tsx';
import { StyleguidePage } from '../features/styleguide/StyleguidePage.tsx';
import { NewTicketPage } from '../features/work/NewTicketPage.tsx';
import { NotePage } from '../features/work/NotePage.tsx';
import { NotesPage } from '../features/work/NotesPage.tsx';
import { OrganizeNotesPage } from '../features/work/OrganizeNotesPage.tsx';
import { TicketPage } from '../features/work/TicketPage.tsx';
import { TicketsPage } from '../features/work/TicketsPage.tsx';

/** Kept apart from the browser router so tests can mount the same routes in memory. */
export const routes: RouteObject[] = [
  {
    element: <Root />,
    errorElement: <RouteError />,
    children: [
      { path: '/onboarding', element: <OnboardingPage /> },
      { path: '/pessoas', element: <PeoplePage /> },
      {
        element: <AppShell />,
        children: [
          { index: true, element: <HomePage /> },
          { path: '/roteiro', element: <RoteiroPage /> },
          { path: '/configuracoes', element: <SettingsPage /> },
          { path: '/ensaios', element: <ReviewPage /> },
          { path: '/ensaios/baralhos', element: <DecksPage /> },
          // Topics and lessons, all open, in any order (docs/adr/0023).
          { path: '/temas/:topic', element: <TopicPage /> },
          { path: '/ingles', element: <EnglishPage /> },
          { path: '/licao/:id', element: <LessonPage /> },
          { path: '/treino/:topic', element: <PracticeRoundPage /> },
          { path: '/sala-de-edicao', element: <EditRoomPage /> },
          { path: '/nivelamento', element: <PlacementPage /> },
          { path: '/nivelamento/:topic', element: <PlacementPage /> },
          { path: '/desplugada', element: <UnpluggedPage /> },
          { path: '/styleguide', element: <StyleguidePage /> },
          // Modo Trabalho: two simple tabs, and the complete screens behind them (docs/adr/0023).
          { path: '/trabalho', element: <NewTicketPage /> },
          { path: '/trabalho/anotacoes', element: <NotesPage /> },
          { path: '/trabalho/anotacoes/organizar', element: <OrganizeNotesPage /> },
          { path: '/trabalho/anotacoes/:id', element: <NotePage /> },
          { path: '/trabalho/chamados', element: <TicketsPage /> },
          { path: '/trabalho/chamados/:id', element: <TicketPage /> },
          { path: '/em-breve', element: <ComingSoonIndexPage /> },
          ...Object.keys(COMING_SOON).map((path) => ({
            path,
            element: <ComingSoonPage path={path} />,
          })),
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
];
