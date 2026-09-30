// Deployed to Vercel as a static SPA build — see vercel.json for the
// catch-all rewrite that lets client-side routes (e.g. /catalog) resolve
// correctly on direct navigation/refresh instead of 404ing.
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";
import { TanStackRouterVite } from '@tanstack/router-plugin/vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [
    tailwindcss(),
    // autoCodeSplitting: each route's component/pendingComponent/
    // errorComponent is split into its own chunk automatically — without it
    // every route (including recharts/leaflet-heavy pages like analytics
    // and live-ops) was bundled into the single initial JS payload. Must
    // come before react() — the router plugin needs to run before JSX
    // transformation to split each route's JSX out correctly.
    TanStackRouterVite({ autoCodeSplitting: true }),
    react(),
    tsconfigPaths()
  ],
  server: {
    port: 5173,
    host: true
  }
});
