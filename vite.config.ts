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
    react(),
    TanStackRouterVite(),
    tsconfigPaths()
  ],
  server: {
    port: 5173,
    host: true
  }
});
