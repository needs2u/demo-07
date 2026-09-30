import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

// Was creating its own QueryClient here, separate from the one main.tsx
// hands to QueryClientProvider — any route `loader` prefetching against
// `Route.useRouteContext().queryClient` filled a cache no `useQuery` call
// anywhere could ever read from, silently defeating that prefetching.
// Takes the shared client as a param now so there's exactly one cache.
export const getRouter = (queryClient: QueryClient) => {
  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Hover/focus over a link now prefetches its route's data ahead of the
    // click instead of only starting the fetch once the user navigates.
    defaultPreload: 'intent',
    // Was 0 — every single hover re-triggered a fresh preload fetch even
    // for a route just visited seconds ago. 30s means a quick back-and-forth
    // reuses the preloaded data instead of refetching it every time.
    defaultPreloadStaleTime: 30_000,
  });

  return router;
};
