import React from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider } from '@tanstack/react-router';
import { QueryClientProvider, QueryClient } from '@tanstack/react-query';
import { getRouter } from './router';
import './styles.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Was unset (defaults to 0) — every remount/navigation refetched
      // dashboard/bookings/workers etc. from scratch even seconds after the
      // last fetch. 30s means normal back-and-forth navigation reuses the
      // cache instead of re-hitting the backend every time.
      staleTime: 30_000,
      // Going back to a page shows what it had straight away (refreshing
      // behind it) for 15 minutes, up from 5.
      gcTime: 15 * 60_000,
      // Was 3 retries with growing pauses, so a failed page sat "loading" for
      // about 7 seconds before saying so.
      retry: 1,
    },
  },
});
const router = getRouter(queryClient);

const rootElement = document.getElementById('root')!;
if (!rootElement.innerHTML) {
  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <React.StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </React.StrictMode>
  );
}
