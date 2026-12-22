/** Providers shared by every screen: server state (TanStack Query), tooltips and the router. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Tooltip } from 'radix-ui';
import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { routes } from './router.tsx';
import { isPcAway } from '../lib/api.ts';
import { isAwayFromPc } from '../lib/pwa.ts';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // The API runs on this machine and only this app writes to it, so data
      // stays fresh until a mutation invalidates it.
      staleTime: Infinity,
      // On a phone away from the PC, a second try only delays the quick note.
      retry: (failures, error) => failures < 1 && !(isAwayFromPc() && isPcAway(error)),
      // The server is not "the internet": a request is always worth trying, and it
      // fails at once (instead of waiting in silence) when the phone has no network.
      networkMode: 'always',
      refetchOnWindowFocus: false,
    },
    mutations: { networkMode: 'always' },
  },
});

const router = createBrowserRouter(routes);

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Tooltip.Provider delayDuration={300}>
        <RouterProvider router={router} />
      </Tooltip.Provider>
    </QueryClientProvider>
  );
}
