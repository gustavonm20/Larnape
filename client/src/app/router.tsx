/** Every screen and its address. Paths in Portuguese, like the interface. */
import type { RouteObject } from 'react-router';
import { AppShell } from './AppShell.tsx';
import { Root } from './Root.tsx';
import { RouteError } from './RouteError.tsx';
import { COMING_SOON } from './navigation.ts';
import { ComingSoonPage } from '../features/coming-soon/ComingSoonPage.tsx';
import { HomePage } from '../features/home/HomePage.tsx';
import { NotFoundPage } from '../features/not-found/NotFoundPage.tsx';
import { OnboardingPage } from '../features/onboarding/OnboardingPage.tsx';
import { PeoplePage } from '../features/people/PeoplePage.tsx';
import { DecksPage } from '../features/review/DecksPage.tsx';
import { PlayerPage } from '../features/player/PlayerPage.tsx';
import { EditRoomPage } from '../features/practice/EditRoomPage.tsx';
import { PlacementPage } from '../features/practice/PlacementPage.tsx';
import { UnpluggedPage } from '../features/practice/UnpluggedPage.tsx';
import { ReviewPage } from '../features/review/ReviewPage.tsx';
import { RoteiroPage } from '../features/roteiro/RoteiroPage.tsx';
import { SettingsPage } from '../features/settings/SettingsPage.tsx';
import { StyleguidePage } from '../features/styleguide/StyleguidePage.tsx';
import { NotePage } from '../features/work/NotePage.tsx';
import { NotesPage } from '../features/work/NotesPage.tsx';
import { TicketPage } from '../features/work/TicketPage.tsx';
import { TicketsPage } from '../features/work/TicketsPage.tsx';
import { WorkHomePage } from '../features/work/WorkHomePage.tsx';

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
          { path: '/episodio/:id', element: <PlayerPage /> },
          { path: '/sala-de-edicao', element: <EditRoomPage /> },
          { path: '/nivelamento', element: <PlacementPage /> },
          { path: '/nivelamento/:topic', element: <PlacementPage /> },
          { path: '/desplugada', element: <UnpluggedPage /> },
          { path: '/styleguide', element: <StyleguidePage /> },
          // Modo Trabalho (Phase 2B, docs/ideias/modo-trabalho.md).
          { path: '/trabalho', element: <WorkHomePage /> },
          { path: '/trabalho/anotacoes', element: <NotesPage /> },
          { path: '/trabalho/anotacoes/:id', element: <NotePage /> },
          { path: '/trabalho/chamados', element: <TicketsPage /> },
          { path: '/trabalho/chamados/:id', element: <TicketPage /> },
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
